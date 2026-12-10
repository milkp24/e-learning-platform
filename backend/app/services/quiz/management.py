import uuid
from datetime import datetime, timedelta, timezone
from flask import current_app
from app.extensions import db
from app.models.quiz import (
    Quiz,
    QuizCondition,
    Question,
    QuizQuestion,
    QuestionOption,
    QuizAttempt,
)
from app.models.user import User
from app.models.classroom import Classroom, ClassroomMember, Lesson
from app.services.quiz.timing import compute_time_difference_seconds
from app.services.audit_helper import record_audit
from app.utils.validators import clean_optional_text, clean_required_text, parse_optional_number


# =====================================================================
# management.py: ฝั่งผู้สอน/แอดมินจัดการข้อสอบ
# - ดูรายการข้อสอบและประวัติการสอบ
# - สร้าง / แก้ไข / ลบ ชุดข้อสอบและคำถาม
# (แยกออกมาจาก quiz_service.py เดิม โดยไม่เปลี่ยนตรรกะ)
# =====================================================================


# =====================================================================
# Phase 5D: Quiz Management, Listing, and Authoring Service Methods
# Single Source of Truth for Quiz CRUD, Queries, and Attempt Histories
# =====================================================================

def get_quiz_manage_details_service(
    quiz_id: uuid.UUID,
    user: User,
) -> tuple[dict | None, str, int]:
    """
    ดึงข้อมูลข้อสอบและคำถามแบบครบถ้วนพร้อมเฉลยและตัวเลือก สำหรับ Instructor/Admin (?mode=manage)
    """
    quiz = db.session.get(Quiz, quiz_id)
    if not quiz:
        return None, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404

    is_owner = quiz.course and str(quiz.course.instructor_id) == str(user.user_id)
    is_admin = user.has_role("admin") or user.has_role("super_admin")
    if not (is_owner or is_admin):
        return None, "Access denied: instructor or admin role required.", 403

    quiz_data = quiz.to_dict(include_condition=True)
    quiz_questions = QuizQuestion.query.filter_by(quiz_id=quiz_id).order_by(QuizQuestion.order_no.asc()).all()
    q_list = []
    for qq in quiz_questions:
        q_dict = qq.question.to_dict(include_options=True)
        q_dict["order_no"] = qq.order_no
        q_list.append(q_dict)
    quiz_data["questions"] = q_list
    return quiz_data, "Quiz details retrieved successfully.", 200


def list_quiz_attempts_service(
    quiz_id: uuid.UUID,
    user: User,
) -> tuple[list | None, str, int]:
    """
    ดึงรายการประวัติการทำแบบทดสอบ (Unified Attempt Listing)
    - นักเรียน: เห็นเฉพาะ attempts ของตนเอง พร้อม score, passing status, time_spent
    - ผู้สอน / Admin: เห็น attempts ของทุกคน พร้อมข้อมูลผู้เรียน (user_display_name, email)
    """
    quiz = db.session.get(Quiz, quiz_id)
    if not quiz:
        return None, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404

    is_owner = quiz.course and str(quiz.course.instructor_id) == str(user.user_id)
    is_admin = user.has_role("admin") or user.has_role("super_admin")

    query = QuizAttempt.query.filter_by(quiz_id=quiz_id)
    if not (is_owner or is_admin):
        query = query.filter_by(user_id=user.user_id)

    attempts = query.order_by(QuizAttempt.started_at.desc()).all()
    results = []
    for att in attempts:
        ad = att.to_dict()
        time_spent = compute_time_difference_seconds(att.submitted_at, att.started_at) if (att.started_at and att.submitted_at) else 0
        ad["time_spent"] = time_spent
        ad["time_used"] = time_spent
        res = att.result
        if res:
            ad["score"] = float(res.score)
            ad["total_score"] = float(res.total_score)
            ad["percentage"] = float(res.percentage)
            ad["is_passed"] = bool(res.is_passed)
            ad["passed"] = bool(res.is_passed)
            ad["feedback"] = res.feedback or ""
            ad["result"] = res.to_dict()
        else:
            ad["score"] = 0.0
            ad["total_score"] = 0.0
            ad["percentage"] = 0.0
            ad["is_passed"] = False
            ad["passed"] = False
            ad["feedback"] = ""
            ad["result"] = None

        if (is_owner or is_admin) and att.user:
            d_name = getattr(att.user, "display_name", None)
            if not d_name and getattr(att.user, "profile", None):
                d_name = getattr(att.user.profile, "display_name", None)
            ad["user_display_name"] = d_name or att.user.email
            ad["user_email"] = att.user.email

        results.append(ad)

    return results, "Attempts retrieved successfully.", 200


# ชนิดคำถามที่สร้าง/แก้ไขผ่านหน้าเว็บได้ (Phase 2 ข้อ 8 เพิ่ม short_answer)
EDITABLE_QUESTION_TYPES = ["multiple_choice", "true_false", "matching", "ordering", "image_choice", "short_answer"]
CODE_LANGUAGES = {"plaintext", "python", "javascript", "c", "cpp", "java", "html", "css", "json", "sql", "bash", "arduino"}


def _clean_question_media(data: dict, partial: bool = False) -> tuple[dict, str]:
    """ตรวจลิงก์วิดีโอและตัวอย่างโค้ดของคำถาม (Phase 2 ข้อ 10–11) คืน (ค่าที่จะบันทึก, ข้อความผิดพลาด)"""
    out = {}
    if not partial or "video_url" in data:
        ok, video_url, message = clean_optional_text(data.get("video_url"), "ลิงก์วิดีโอ", 500)
        if not ok:
            return {}, message
        if video_url and not (video_url.startswith(("https://", "http://")) or video_url.startswith("/")):
            return {}, "ลิงก์วิดีโอต้องขึ้นต้นด้วย https:// เช่น ลิงก์ YouTube หรือไฟล์ .mp4"
        if video_url and video_url.lower().startswith("javascript:"):
            return {}, "ลิงก์วิดีโอไม่ถูกต้อง"
        out["video_url"] = video_url
    if not partial or "code_snippet" in data:
        ok, code, message = clean_optional_text(data.get("code_snippet"), "ตัวอย่างโค้ด", 10000)
        if not ok:
            return {}, message
        out["code_snippet"] = code
    if not partial or "code_language" in data:
        lang = (data.get("code_language") or "plaintext")
        if not isinstance(lang, str) or lang.strip().lower() not in CODE_LANGUAGES:
            return {}, "ภาษาของตัวอย่างโค้ดไม่รองรับ"
        out["code_language"] = lang.strip().lower()
    return out, ""


def _validate_short_answer_options(raw_options: list) -> str:
    """คำถามแบบข้อความต้องมีคำตอบที่ยอมรับอย่างน้อย 1 คำตอบ"""
    texts = []
    for item in raw_options:
        text = item.get("option_text") or item.get("text") if isinstance(item, dict) else item
        if isinstance(text, str) and text.strip():
            texts.append(text.strip())
    if not texts:
        return "คำถามแบบข้อความต้องกำหนดคำตอบที่ถูกอย่างน้อย 1 คำตอบ"
    return ""


def _resolve_lesson_for_course(lesson_raw, classroom_id: uuid.UUID) -> tuple[Lesson | None, str]:
    """แปลง lesson_id และตรวจว่าบทเรียนอยู่ในคอร์สเดียวกับแบบทดสอบ (แบบทดสอบท้ายบท, ข้อ 15)"""
    if lesson_raw in (None, ""):
        return None, ""
    try:
        lesson_uuid = lesson_raw if isinstance(lesson_raw, uuid.UUID) else uuid.UUID(str(lesson_raw))
    except (ValueError, TypeError):
        return None, "รูปแบบรหัสบทเรียนไม่ถูกต้อง"
    lesson = db.session.get(Lesson, lesson_uuid)
    if not lesson or str(lesson.classroom_id) != str(classroom_id):
        return None, "บทเรียนที่เลือกไม่ได้อยู่ในคอร์สนี้ กรุณาเลือกบทเรียนใหม่"
    return lesson, ""


def _lesson_lock_state(quiz: Quiz, user: User) -> bool:
    """คืน True ถ้าแบบทดสอบท้ายบทยังล็อกสำหรับผู้ใช้ (ยังเรียนบทก่อนหน้าไม่จบ)"""
    if not quiz.lesson:
        return False
    from app.services.lesson_service import LessonService
    unlocked, _reason = LessonService.is_lesson_unlocked_for_user(quiz.lesson, user)
    return not unlocked


def _hidden_from_learner(quiz: Quiz, questions_count: int, user: User) -> bool:
    """
    แบบทดสอบที่ยังไม่พร้อมให้ผู้เรียนเห็น: ผูกกับบทฉบับร่าง หรือยังไม่มีคำถาม
    (Quiz ยังไม่มีสถานะฉบับร่าง/เผยแพร่ของตัวเอง) ผู้ที่จัดการคอร์สได้ยังเห็นทั้งหมด
    """
    from app.services.classroom_service import ClassroomService
    # ผู้ดูแลระบบเห็นทุกชุด (รวมแบบทดสอบที่ไม่ได้ผูกคอร์สโดยตรง) ตัวเลขจึงตรงกับ Dashboard
    if user.has_role("admin") or user.has_role("super_admin"):
        return False
    course = quiz.course or (quiz.lesson.classroom if quiz.lesson else None)
    if course and ClassroomService.can_manage_classroom(course, user):
        return False
    if quiz.lesson and quiz.lesson.status == "draft":
        return True
    return questions_count == 0


def list_quizzes_service(
    user: User,
    course_id: uuid.UUID | None = None,
) -> list:
    """
    แสดงรายการแบบทดสอบทั้งหมด กรองตาม course_id หรือสิทธิ์ของผู้ใช้งาน
    """
    query = Quiz.query
    if course_id:
        # ข้อ 14: ระบุคอร์สมาเอง ต้องเป็นคอร์สที่ผู้ใช้มองเห็นได้ ไม่อย่างนั้นได้รายการว่าง
        from app.services.classroom_service import ClassroomService
        classroom = db.session.get(Classroom, course_id)
        if not classroom or not ClassroomService.can_view_classroom(classroom, user):
            return []
        query = query.filter_by(course_id=course_id)
    elif not (user.has_role("admin") or user.has_role("super_admin")):
        if user.has_role("instructor"):
            taught_courses = Classroom.query.filter_by(instructor_id=user.user_id).all()
            taught_ids = [c.classroom_id for c in taught_courses]
            query = query.filter(Quiz.course_id.in_(taught_ids))
        else:
            enrolled = ClassroomMember.query.filter(
                ClassroomMember.user_id == user.user_id,
                ClassroomMember.status != "cancelled",
            ).all()
            enrolled_ids = [cm.classroom_id for cm in enrolled]
            query = query.filter(Quiz.course_id.in_(enrolled_ids))

    quizzes = query.order_by(Quiz.created_at.desc()).all()
    is_staff = user.has_role("admin") or user.has_role("super_admin") or user.has_role("instructor")
    stats = {}
    if is_staff:
        from app.services.quiz.report import quiz_stats_map
        stats = quiz_stats_map([q.quiz_id for q in quizzes])
    results = []
    for q in quizzes:
        questions_count = q.quiz_questions.count()
        if _hidden_from_learner(q, questions_count, user):
            continue
        d = q.to_dict(include_condition=True)
        d["questions_count"] = questions_count
        # แบบทดสอบท้ายบทที่ไม่ได้ระบุคอร์สโดยตรง ใช้คอร์สของบทเรียนแทน
        course = q.course or (q.lesson.classroom if q.lesson else None)
        if not d.get("course_id") and course is not None:
            d["course_id"] = str(course.classroom_id)
        d["course_title"] = course.title if course else "คอร์สเรียนทั่วไป"
        d["lesson_title"] = q.lesson.title if q.lesson else None
        if is_staff:
            # สรุปผู้ส่ง/ผ่าน/ไม่ผ่าน สำหรับหน้าจัดการ (นับจากครั้งที่ดีที่สุดของแต่ละคน)
            d["stats"] = stats.get(q.quiz_id)
        results.append(d)
    return results


def list_classroom_quizzes_service(
    classroom_id: uuid.UUID,
    user: User,
) -> tuple[dict | None, str, int]:
    """
    แสดงรายการแบบทดสอบทั้งหมดในคอร์สเรียนที่ระบุ
    """
    classroom = db.session.get(Classroom, classroom_id)
    # ข้อ 14: คอร์สที่ผู้ใช้มองไม่เห็น (เช่นฉบับร่างของผู้สอนคนอื่น) ตอบ 404 เหมือนไม่มีคอร์สนี้
    from app.services.classroom_service import ClassroomService
    if not classroom or not ClassroomService.can_view_classroom(classroom, user):
        return None, "ไม่พบคอร์สเรียน", 404

    quizzes = Quiz.query.filter_by(course_id=classroom_id).order_by(Quiz.created_at.desc()).all()
    # จำนวนครั้งที่ผู้ใช้คนนี้ทำไปแล้ว (นับแบบเดียวกับ start_quiz_attempt) ให้หน้าบทเรียนบอก "ใช้สิทธิ์ครบแล้ว" ได้
    used_by_quiz = {}
    if quizzes:
        rows = (
            db.session.query(QuizAttempt.quiz_id, db.func.count(QuizAttempt.attempt_id))
            .filter(
                QuizAttempt.user_id == user.user_id,
                QuizAttempt.quiz_id.in_([q.quiz_id for q in quizzes]),
                QuizAttempt.status.in_(["completed", "submitted", "expired", "time_expired"]),
            )
            .group_by(QuizAttempt.quiz_id)
            .all()
        )
        used_by_quiz = {str(qid): int(n) for qid, n in rows}
    results = []
    for q in quizzes:
        questions_count = q.quiz_questions.count()
        if _hidden_from_learner(q, questions_count, user):
            continue
        d = q.to_dict(include_condition=True)
        d["questions_count"] = questions_count
        d["course_title"] = classroom.title
        d["lesson_title"] = q.lesson.title if q.lesson else None
        d["lesson_sequence_no"] = q.lesson.sequence_no if q.lesson else None
        d["is_locked"] = _lesson_lock_state(q, user)
        used = used_by_quiz.get(str(q.quiz_id), 0)
        max_att = q.condition.max_attempts if q.condition else None
        d["my_attempts_used"] = used
        d["my_remaining_attempts"] = max(0, max_att - used) if max_att else None
        d["my_can_attempt"] = (not max_att) or used < max_att
        results.append(d)

    return {
        "course_id": str(classroom_id),
        "quizzes": results,
        "exams": results,
    }, "Classroom quizzes retrieved successfully.", 200


def create_quiz_service(
    classroom_id: uuid.UUID,
    user: User,
    data: dict,
    lesson_id: uuid.UUID | None = None,
) -> tuple[dict | None, str, int]:
    """
    สร้างแบบทดสอบใหม่พร้อมเงื่อนไข QuizCondition
    """
    classroom = db.session.get(Classroom, classroom_id)
    if not classroom:
        return None, "Classroom not found.", 404

    is_owner = str(classroom.instructor_id) == str(user.user_id)
    is_admin = user.has_role("admin") or user.has_role("super_admin")
    if not (is_owner or is_admin):
        return None, "Access denied: you are not the instructor of this course.", 403

    ok, title, message = clean_required_text(data.get("title"), "ชื่อแบบทดสอบ", 255)
    if not ok:
        return None, message, 400
    ok, description, message = clean_optional_text(data.get("description"), "คำอธิบาย", 5000)
    if not ok:
        return None, message, 400
    conditions, message = _parse_quiz_conditions(data)
    if message:
        return None, message, 400

    lesson, message = _resolve_lesson_for_course(lesson_id, classroom_id)
    if message:
        return None, message, 400

    new_quiz = Quiz(
        course_id=classroom_id,
        lesson_id=lesson.lesson_id if lesson else None,
        title=title,
        description=description,
    )

    try:
        db.session.add(new_quiz)
        db.session.flush()

        condition = QuizCondition(
            quiz_id=new_quiz.quiz_id,
            max_attempts=conditions.get("max_attempts"),
            time_limit_minutes=conditions.get("time_limit_minutes"),
            passing_score=conditions.get("passing_score", 70.0),
            available_from=conditions.get("available_from"),
            available_until=conditions.get("available_until"),
        )
        db.session.add(condition)
        record_audit(user, "QUIZ_CREATED", "quiz", new_quiz.quiz_id,
                     {"title": new_quiz.title, "course_id": str(classroom_id)})
        db.session.commit()

        quiz_dict = new_quiz.to_dict(include_condition=True)
        return quiz_dict, "Quiz created successfully.", 201
    except Exception as e:
        db.session.rollback()
        current_app.logger.error("Failed to create quiz: %s", e, exc_info=True)
        return None, _internal_error_message(e), 500


def update_quiz_service(
    quiz_id: uuid.UUID,
    user: User,
    data: dict,
) -> tuple[dict | None, str, int]:
    """
    แก้ไขข้อมูลแบบทดสอบ เกณฑ์คะแนน และจำนวนครั้งที่ทำได้
    """
    quiz = db.session.get(Quiz, quiz_id)
    if not quiz:
        return None, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404

    is_owner = quiz.course and str(quiz.course.instructor_id) == str(user.user_id)
    is_admin = user.has_role("admin") or user.has_role("super_admin")
    if not (is_owner or is_admin):
        return None, "Access denied.", 403

    if "title" in data:
        ok, title, message = clean_required_text(data.get("title"), "ชื่อแบบทดสอบ", 255)
        if not ok:
            return None, message, 400
        quiz.title = title

    if "description" in data:
        ok, description, message = clean_optional_text(data.get("description"), "คำอธิบาย", 5000)
        if not ok:
            return None, message, 400
        quiz.description = description

    if "lesson_id" in data:
        lesson, message = _resolve_lesson_for_course(data.get("lesson_id"), quiz.course_id)
        if message:
            return None, message, 400
        quiz.lesson_id = lesson.lesson_id if lesson else None

    conditions, message = _parse_quiz_conditions(data)
    if message:
        return None, message, 400

    if not quiz.condition:
        quiz.condition = QuizCondition(quiz_id=quiz.quiz_id)
        db.session.add(quiz.condition)

    if "passing_score" in conditions:
        quiz.condition.passing_score = conditions["passing_score"]
    if "max_attempts" in conditions:
        quiz.condition.max_attempts = conditions["max_attempts"]
    if "time_limit_minutes" in conditions:
        quiz.condition.time_limit_minutes = conditions["time_limit_minutes"]
    if "available_from" in conditions:
        quiz.condition.available_from = conditions["available_from"]
    if "available_until" in conditions:
        quiz.condition.available_until = conditions["available_until"]
    start, end = quiz.condition.available_from, quiz.condition.available_until
    if start and end and (start if start.tzinfo else start.replace(tzinfo=timezone.utc)) >= (end if end.tzinfo else end.replace(tzinfo=timezone.utc)):
        return None, "วันปิดแบบทดสอบต้องอยู่หลังวันเปิด", 400

    try:
        record_audit(user, "QUIZ_UPDATED", "quiz", quiz.quiz_id,
                     {"title": quiz.title, "fields": sorted(k for k in data.keys())[:20]})
        db.session.commit()
        quiz_dict = quiz.to_dict(include_condition=True)
        return quiz_dict, "Quiz updated successfully.", 200
    except Exception as e:
        db.session.rollback()
        current_app.logger.error("Failed to update quiz: %s", e, exc_info=True)
        return None, _internal_error_message(e), 500


def delete_quiz_service(
    quiz_id: uuid.UUID,
    user: User,
) -> tuple[bool, str, int]:
    """
    ลบแบบทดสอบออกจากระบบ
    """
    quiz = db.session.get(Quiz, quiz_id)
    if not quiz:
        return False, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404

    is_owner = quiz.course and str(quiz.course.instructor_id) == str(user.user_id)
    is_admin = user.has_role("admin") or user.has_role("super_admin")
    if not (is_owner or is_admin):
        return False, "Access denied.", 403

    try:
        record_audit(user, "QUIZ_DELETED", "quiz", quiz.quiz_id, {"title": quiz.title})
        db.session.delete(quiz)
        db.session.commit()
        return True, "Quiz deleted successfully.", 200
    except Exception as e:
        db.session.rollback()
        current_app.logger.error("Failed to delete quiz: %s", e, exc_info=True)
        return False, _internal_error_message(e), 500


def add_question_to_quiz_service(
    quiz_id: uuid.UUID,
    user: User,
    data: dict,
) -> tuple[dict | None, str, int]:
    """
    เพิ่มข้อคำถามและตัวเลือกลงในแบบทดสอบ คำนวณ order_no ถัดไปโดยอัตโนมัติ
    """
    quiz = db.session.get(Quiz, quiz_id)
    if not quiz:
        return None, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404

    if quiz.course:
        is_owner = str(quiz.course.instructor_id) == str(user.user_id)
        is_admin = user.has_role("admin") or user.has_role("super_admin")
        if not (is_owner or is_admin):
            return None, "Access denied.", 403

    ok, question_text, message = clean_required_text(data.get("question_text"), "คำถาม", 5000)
    if not ok:
        return None, message, 400

    raw_type = data.get("question_type") or "multiple_choice"
    if not isinstance(raw_type, str):
        return None, "ประเภทคำถามไม่ถูกต้อง", 400
    q_type = raw_type.lower().strip()
    if q_type not in EDITABLE_QUESTION_TYPES:
        return None, f"ไม่รองรับประเภทคำถาม '{q_type}'", 400

    media, message = _clean_question_media(data)
    if message:
        return None, message, 400

    ok, explanation, message = clean_optional_text(data.get("explanation"), "คำอธิบายเฉลย", 5000)
    if not ok:
        return None, message, 400
    ok, image_url, message = clean_optional_text(data.get("image_url"), "ลิงก์รูปภาพ", 500)
    if not ok:
        return None, message, 400
    ok, points_val, message = parse_optional_number(data.get("points"), "คะแนน", min_value=0, max_value=1000, default=1.0)
    if not ok:
        return None, message, 400
    raw_options = data.get("options") or []
    if not isinstance(raw_options, list) or len(raw_options) > 20:
        return None, "ตัวเลือกคำตอบต้องเป็นรายการ และมีได้ไม่เกิน 20 ข้อ", 400
    if q_type == "short_answer":
        message = _validate_short_answer_options(raw_options)
        if message:
            return None, message, 400

    order_no = data.get("order_no")
    if order_no is None:
        last_qq = QuizQuestion.query.filter_by(quiz_id=quiz_id).order_by(QuizQuestion.order_no.desc()).first()
        order_no = (last_qq.order_no + 1) if last_qq else 1

    try:
        new_question = Question(
            question_text=question_text.strip(),
            question_type=q_type,
            image_url=image_url,
            points=points_val,
            explanation=explanation,
            **media,
        )
        db.session.add(new_question)
        db.session.flush()

        qq_map = QuizQuestion(
            quiz_id=quiz_id,
            question_id=new_question.question_id,
            order_no=order_no,
        )
        db.session.add(qq_map)

        q_type_for_options = q_type
        for idx, opt_item in enumerate(raw_options):
            opt_img = None
            if isinstance(opt_item, dict):
                opt_text = opt_item.get("option_text") or opt_item.get("text") or ""
                opt_img = opt_item.get("image_url")
                is_correct = bool(opt_item.get("is_correct", False)) or q_type_for_options == "short_answer"
                opt_order = opt_item.get("order_no", idx + 1)
            elif isinstance(opt_item, str):
                opt_text = opt_item
                is_correct = q_type_for_options == "short_answer"
                opt_order = idx + 1
            else:
                continue

            q_opt = QuestionOption(
                question_id=new_question.question_id,
                option_text=str(opt_text).strip(),
                image_url=str(opt_img).strip() if (opt_img and isinstance(opt_img, str) and str(opt_img).strip()) else None,
                is_correct=is_correct,
                order_no=opt_order,
            )
            db.session.add(q_opt)

        record_audit(user, "QUESTION_CREATED", "question", new_question.question_id,
                     {"quiz_id": str(quiz_id), "quiz_title": quiz.title, "question_type": q_type,
                      "question_text": question_text[:120]})
        db.session.commit()

        res_data = {
            "question": new_question.to_dict(include_options=True),
            "order_no": order_no,
        }
        return res_data, "Question added to quiz successfully.", 201
    except Exception as e:
        db.session.rollback()
        current_app.logger.error("Failed to add question: %s", e, exc_info=True)
        return None, _internal_error_message(e), 500


def update_question_service(
    quiz_id: uuid.UUID,
    question_id: uuid.UUID,
    user: User,
    data: dict,
) -> tuple[dict | None, str, int]:
    """
    แก้ไขข้อคำถาม ตัวเลือก เฉลย และคะแนน
    """
    quiz = db.session.get(Quiz, quiz_id)
    if not quiz:
        return None, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404

    is_owner = quiz.course and str(quiz.course.instructor_id) == str(user.user_id)
    is_admin = user.has_role("admin") or user.has_role("super_admin")
    if not (is_owner or is_admin):
        return None, "Access denied.", 403

    question = db.session.get(Question, question_id)
    if not question:
        return None, "Question not found.", 404

    if "question_text" in data:
        ok, qt, message = clean_required_text(data.get("question_text"), "คำถาม", 5000)
        if not ok:
            return None, message, 400
        question.question_text = qt

    if "question_type" in data:
        raw_type = data.get("question_type") or "multiple_choice"
        if not isinstance(raw_type, str):
            return None, "ประเภทคำถามไม่ถูกต้อง", 400
        q_type = raw_type.lower().strip()
        if q_type not in EDITABLE_QUESTION_TYPES:
            return None, f"ไม่รองรับประเภทคำถาม '{q_type}'", 400
        question.question_type = q_type

    media, message = _clean_question_media(data, partial=True)
    if message:
        return None, message, 400
    for key, value in media.items():
        setattr(question, key, value)

    if "image_url" in data:
        ok, img, message = clean_optional_text(data.get("image_url"), "ลิงก์รูปภาพ", 500)
        if not ok:
            return None, message, 400
        question.image_url = img

    if "points" in data:
        ok, pts, message = parse_optional_number(data.get("points"), "คะแนน", min_value=0, max_value=1000, default=1.0)
        if not ok:
            return None, message, 400
        question.points = pts

    if "explanation" in data:
        ok, explanation, message = clean_optional_text(data.get("explanation"), "คำอธิบายเฉลย", 5000)
        if not ok:
            return None, message, 400
        question.explanation = explanation

    if "options" in data:
        raw_options = data.get("options") or []
        if not isinstance(raw_options, list) or len(raw_options) > 20:
            return None, "ตัวเลือกคำตอบต้องเป็นรายการ และมีได้ไม่เกิน 20 ข้อ", 400
        if (question.question_type or "") == "short_answer":
            message = _validate_short_answer_options(raw_options)
            if message:
                return None, message, 400
        QuestionOption.query.filter_by(question_id=question_id).delete()
        q_type_for_options = (question.question_type or "").lower()
        for idx, opt_item in enumerate(raw_options):
            opt_img = None
            if isinstance(opt_item, dict):
                opt_text = opt_item.get("option_text") or opt_item.get("text") or ""
                opt_img = opt_item.get("image_url")
                is_correct = bool(opt_item.get("is_correct", False)) or q_type_for_options == "short_answer"
                opt_order = opt_item.get("order_no", idx + 1)
            elif isinstance(opt_item, str):
                opt_text = opt_item
                is_correct = q_type_for_options == "short_answer"
                opt_order = idx + 1
            else:
                continue

            q_opt = QuestionOption(
                question_id=question_id,
                option_text=str(opt_text).strip(),
                image_url=str(opt_img).strip() if (opt_img and isinstance(opt_img, str) and str(opt_img).strip()) else None,
                is_correct=is_correct,
                order_no=opt_order,
            )
            db.session.add(q_opt)

    try:
        record_audit(user, "QUESTION_UPDATED", "question", question.question_id,
                     {"quiz_id": str(quiz_id), "question_text": (question.question_text or "")[:120],
                      "fields": sorted(k for k in data.keys())[:20]})
        db.session.commit()
        return question.to_dict(include_options=True), "Question updated successfully.", 200
    except Exception as e:
        db.session.rollback()
        current_app.logger.error("Failed to update question: %s", e, exc_info=True)
        return None, _internal_error_message(e), 500


def delete_question_service(
    quiz_id: uuid.UUID,
    question_id: uuid.UUID,
    user: User,
) -> tuple[bool, str, int]:
    """
    ลบข้อคำถามออกจากแบบทดสอบ
    """
    quiz = db.session.get(Quiz, quiz_id)
    if not quiz:
        return False, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404

    is_owner = quiz.course and str(quiz.course.instructor_id) == str(user.user_id)
    is_admin = user.has_role("admin") or user.has_role("super_admin")
    if not (is_owner or is_admin):
        return False, "Access denied.", 403

    qq = QuizQuestion.query.filter_by(quiz_id=quiz_id, question_id=question_id).first()
    if not qq:
        return False, "Question not linked to this quiz.", 404

    try:
        db.session.delete(qq)
        question = db.session.get(Question, question_id)
        record_audit(user, "QUESTION_DELETED", "question", question_id,
                     {"quiz_id": str(quiz_id), "question_text": (question.question_text or "")[:120] if question else ""})
        if question:
            db.session.delete(question)
        db.session.commit()
        return True, "Question deleted successfully.", 200
    except Exception as e:
        db.session.rollback()
        current_app.logger.error("Failed to delete question: %s", e, exc_info=True)
        return False, _internal_error_message(e), 500


def _internal_error_message(exc):
    """ข้อ 39: บันทึกรายละเอียดลง Log แต่ส่งข้อความที่ปลอดภัยให้ผู้ใช้"""
    from flask import current_app
    from app.utils.errors import INTERNAL_ERROR_MESSAGE
    current_app.logger.exception("Quiz service error: %s", exc)
    return INTERNAL_ERROR_MESSAGE


def _parse_quiz_conditions(data: dict):
    """ข้อ 37: ตรวจเงื่อนไขแบบทดสอบ คืน (ค่าที่ผ่านการตรวจ, ข้อความ Error)"""
    values = {}
    for key, label, kwargs in (
        ("max_attempts", "จำนวนครั้งที่ทำได้", {"integer": True, "min_value": 1, "max_value": 100}),
        ("time_limit_minutes", "เวลาทำแบบทดสอบ (นาที)", {"integer": True, "min_value": 1, "max_value": 600}),
        ("passing_score", "คะแนนผ่านขั้นต่ำ (%)", {"min_value": 0, "max_value": 100, "default": 70.0}),
    ):
        if key not in data:
            continue
        ok, value, message = parse_optional_number(data.get(key), label, **kwargs)
        if not ok:
            return None, message
        values[key] = value
    # วันเปิด/ปิดแบบทดสอบ (ISO 8601 เช่น 2026-12-01T09:00:00+07:00) ว่าง = ไม่จำกัด
    for key, label in (("available_from", "วันเปิดแบบทดสอบ"), ("available_until", "วันปิดแบบทดสอบ")):
        if key not in data:
            continue
        raw = data.get(key)
        if raw in (None, ""):
            values[key] = None
            continue
        try:
            dt = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
        except ValueError:
            return None, f"{label}ไม่ถูกต้อง กรุณาเลือกวันและเวลาใหม่"
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone(timedelta(hours=7)))  # ไม่ระบุเขตเวลา = เวลาไทย
        values[key] = dt.astimezone(timezone.utc)
    start, end = values.get("available_from"), values.get("available_until")
    if start and end and start >= end:
        return None, "วันปิดแบบทดสอบต้องอยู่หลังวันเปิด"
    return values, None
