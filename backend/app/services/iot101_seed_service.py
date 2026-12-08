# -*- coding: utf-8 -*-
# =====================================================================
# iot101_seed_service.py — สร้าง/อัปเดตคอร์ส IoT 101 ในระบบคอร์สจริง
# Phase 2 ข้อ 5 (UAT-045): แทนหน้า /classrooms/iot-101 ที่ใช้ Mock Data
#
# สร้างครบ: คอร์ส → Chapter / บทเรียน 0–7 → EP (Episode + เนื้อหา) → Mission ท้ายบท (Exercise)
#           → แบบทดสอบท้ายบท (คลังคำถาม 63 ข้อ) → Skill และ Mission (สำหรับนับ "สำเร็จภารกิจ")
#
# รันซ้ำได้ (idempotent): ค้นจากชื่อคอร์ส ลำดับบท และลำดับ EP แล้วอัปเดตในที่เดิม
# - ไม่ลบคอร์ส บทเรียน หรือ EP ที่มีอยู่ จึงไม่กระทบความก้าวหน้าของผู้เรียน
# - เนื้อหา EP อัปเดตทับตามลำดับ (content_id เดิมคงอยู่)
# - id ของกิจกรรมใน Mission คงที่ (uuid5) คำตอบเก่าของผู้เรียนจึงยังผูกกับกิจกรรมเดิม
# - แตะเฉพาะข้อมูลของคอร์ส IoT 101 เท่านั้น
# วิธีใช้: cd backend && flask seed-iot101
# =====================================================================
import os
import re
import secrets
import shutil
import uuid

from app.extensions import db
from app.models.classroom import Chapter, Classroom, Content, CourseCategory, Episode, Lesson
from app.models.exercise import Exercise
from app.models.gamification import Mission
from app.models.progress import Skill
from app.models.quiz import Question, QuestionOption, Quiz, QuizCondition, QuizQuestion
from app.models.role import Role
from app.models.user import User, UserProfile
from app.seed_data import iot101_content as content
from app.seed_data import iot101_questions as question_bank
from app.services.exercise_service import ExerciseService

INSTRUCTOR_EMAIL = "iot101_instructor@elearning.internal"
# namespace คงที่ ใช้สร้าง id กิจกรรมแบบเดิมทุกครั้งที่รัน seed
ACTIVITY_NAMESPACE = uuid.UUID("6f1d5c1e-4a51-4b8e-9c55-101101101101")


def pick_course_lesson(course_id, seq, title=None):
    """เลือกบทที่ใช้จริงเมื่อมีหลายบทลำดับเดียวกัน (ข้อมูลเก่าเคยมีบทซ้ำ)

    เดิมใช้ .first() ซึ่งเลือกบทไม่แน่นอน ทำให้รันซ้ำแล้วไปแก้ชื่อบทเก่าที่ค้างให้กลายเป็นบทซ้ำ
    เลือกบทที่ไม่ใช่ฉบับร่าง และมีแบบทดสอบ/EP/เนื้อหาผูกอยู่มากที่สุด
    เสมอกันเลือกบทที่ชื่อตรงหลักสูตร แล้วจึงเรียงตามรหัส (ให้ผลเหมือนเดิมทุกครั้ง)
    """
    candidates = Lesson.query.filter_by(classroom_id=course_id, sequence_no=seq).all()
    if not candidates:
        return None

    def score(lesson):
        return (
            lesson.status != "draft",
            Quiz.query.filter_by(lesson_id=lesson.lesson_id).count(),
            Episode.query.filter_by(lesson_id=lesson.lesson_id).count(),
            Content.query.filter_by(lesson_id=lesson.lesson_id).count(),
            title is not None and lesson.title == title,
        )

    best = max(score(lesson) for lesson in candidates)
    tied = [lesson for lesson in candidates if score(lesson) == best]
    return min(tied, key=lambda lesson: str(lesson.lesson_id))


def _find_course():
    return Classroom.query.filter(
        Classroom.title.ilike("%IoT 101%") | Classroom.title.ilike("%ภารกิจปลุกเมืองให้ฉลาด%")
    ).order_by(Classroom.created_at.asc()).first()


def _ensure_instructor(instructor: User | None) -> User:
    if instructor:
        return instructor
    user = User.query.filter_by(email=INSTRUCTOR_EMAIL).first()
    if not user:
        user = User(email=INSTRUCTOR_EMAIL, status="active")
        # บัญชีระบบสำหรับเป็นเจ้าของคอร์ส ไม่มีใครรู้รหัสผ่าน (สุ่มทุกครั้งที่สร้าง)
        user.set_password(secrets.token_urlsafe(24))
        role = Role.query.filter_by(role_name="instructor").first()
        if role:
            user.roles = [role]
        db.session.add(user)
        db.session.flush()
        db.session.add(UserProfile(user_id=user.user_id, display_name="ทีมผู้สอน IoT 101"))
        db.session.flush()
    return user


def _ensure_skills():
    for name, desc in content.SKILLS:
        if not Skill.query.filter_by(name=name).first():
            db.session.add(Skill(name=name, description=desc, category="IoT"))


def _ensure_category():
    name = content.COURSE["category"]
    cat = CourseCategory.query.filter_by(name=name).first()
    if not cat:
        cat = CourseCategory(name=name, description="Internet of Things และเทคโนโลยีอัจฉริยะ")
        db.session.add(cat)
        db.session.flush()
    return cat


def _episode_blocks(ep: dict) -> list[tuple[str, str, str]]:
    """แปลง EP เป็นรายการเนื้อหา (content_type, caption, content_data) ตามลำดับแบบมาตรฐาน"""
    blocks = []
    for key, caption, ctype in content.SECTION_ORDER:
        value = ep.get(key)
        if value:
            blocks.append((ctype, caption, value))
    return blocks


def _sync_episode(lesson: Lesson, seq: int, ep: dict) -> Episode:
    title = f"{ep['code']} — {ep['title']}"
    episode = Episode.query.filter_by(lesson_id=lesson.lesson_id, sequence_no=seq).first()
    if not episode:
        episode = Episode(lesson_id=lesson.lesson_id, sequence_no=seq, title=title)
        db.session.add(episode)
        db.session.flush()
    episode.title = title
    episode.description = ep.get("problem") or ep.get("story") or ep.get("new_component")
    episode.status = "active"

    blocks = _episode_blocks(ep)
    existing = Content.query.filter_by(episode_id=episode.episode_id).order_by(Content.sequence_no.asc()).all()
    for i, (ctype, caption, data) in enumerate(blocks, start=1):
        row = existing[i - 1] if i - 1 < len(existing) else None
        if row is None:
            row = Content(episode_id=episode.episode_id, lesson_id=lesson.lesson_id)
            db.session.add(row)
        row.content_type = ctype
        row.caption = caption
        row.content_data = data
        row.sequence_no = i
        row.lesson_id = lesson.lesson_id
    # เนื้อหาเกินจากเวอร์ชันก่อน (ถ้ามี) ของคอร์สนี้เท่านั้น
    for extra in existing[len(blocks):]:
        db.session.delete(extra)
    return episode


def _sync_mission(lesson: Lesson, chapter: dict) -> Exercise:
    spec = chapter["mission"]
    activities = []
    for i, act in enumerate(spec["activities"], start=1):
        item = dict(act)
        item["id"] = str(uuid.uuid5(ACTIVITY_NAMESPACE, f"ch{chapter['seq']}-act{i}"))
        item["order"] = i
        activities.append(ExerciseService.validate_activity_item(item))
    total = sum(a["score"] for a in activities)

    exercise = Exercise.query.filter_by(lesson_id=lesson.lesson_id, title=spec["title"]).first()
    if not exercise:
        exercise = Exercise(lesson_id=lesson.lesson_id, title=spec["title"])
        db.session.add(exercise)
    exercise.instructions = spec["description"]
    exercise.exercise_type = "mission"
    exercise.total_score = total
    exercise.xp_reward = 150 if chapter["seq"] == 7 else 50
    exercise.time_limit = 0
    exercise.max_attempts = None
    exercise.status = "published"
    exercise.contents_data = []
    exercise.activities_data = activities
    exercise.checklists_data = []

    # Mission (Gamification): ผูกด้วยชื่อกิจกรรมภารกิจ ทำให้ส่งแบบฝึกหัดแล้วนับเป็น "สำเร็จภารกิจ"
    for act in activities:
        if act["type"] != "mission":
            continue
        m = Mission.query.filter_by(title=act["title"]).first()
        if not m:
            m = Mission(title=act["title"])
            db.session.add(m)
        m.description = f"{spec['title']} — {act.get('goal') or act.get('instruction')}"
        m.mission_type = "iot101"
        m.reward_xp = exercise.xp_reward
    return exercise


def _sync_quiz(course: Classroom, lesson: Lesson, seq: int) -> tuple[Quiz, int]:
    title, desc, passing, minutes = question_bank.QUIZZES[seq]
    quiz = Quiz.query.filter_by(course_id=course.classroom_id, title=title).first()
    if not quiz:
        quiz = Quiz(course_id=course.classroom_id, lesson_id=lesson.lesson_id, title=title, description=desc)
        db.session.add(quiz)
        db.session.flush()
        db.session.add(QuizCondition(
            quiz_id=quiz.quiz_id, passing_score=passing, time_limit_minutes=minutes, max_attempts=5,
        ))
    quiz.lesson_id = lesson.lesson_id

    count = 0
    for q_data in [q for q in question_bank.QUESTIONS if q["chapter_seq"] == seq]:
        count += 1
        q_rec = Question.query.filter_by(question_text=q_data["question_text"]).first()
        if not q_rec:
            q_rec = Question(
                question_text=q_data["question_text"],
                question_type=q_data["question_type"],
                explanation=q_data.get("explanation"),
                points=q_data.get("points", 1.0),
                scenario=q_data.get("scenario"),
                difficulty=q_data.get("difficulty"),
                skill=q_data.get("skill"),
                concept=q_data.get("concept"),
                learning_objective=q_data.get("learning_objective"),
                chapter=f"Chapter {seq}",
                episode=f"EP {seq}.1",
            )
            db.session.add(q_rec)
            db.session.flush()
            for opt in q_data.get("options", []):
                db.session.add(QuestionOption(
                    question_id=q_rec.question_id,
                    option_text=opt.get("text", ""),
                    image_url=opt.get("image_url"),
                    is_correct=opt.get("is_correct", False),
                    order_no=opt.get("order", 1),
                ))
        elif q_rec.question_type == "ordering":
            # ข้อมูลเก่ามีเลข "1. 2. 3." นำหน้าตัวเลือก ซึ่งบอกเฉลยให้ผู้เรียน (B-02)
            for opt in q_rec.options:
                if opt.option_text:
                    opt.option_text = re.sub(r"^\s*\d+\.\s*", "", opt.option_text)
        qq = QuizQuestion.query.filter_by(quiz_id=quiz.quiz_id, question_id=q_rec.question_id).first()
        if not qq:
            db.session.add(QuizQuestion(quiz_id=quiz.quiz_id, question_id=q_rec.question_id, order_no=count))
        else:
            qq.order_no = count
    return quiz, count


def ensure_seed_images() -> list[str]:
    """
    คัดลอกภาพประกอบคำถามแบบเลือกรูป (seed_data/images) ไปโฟลเดอร์อัปโหลด ถ้ายังไม่มี (B-12)
    โฟลเดอร์ uploads/ ถูก gitignore ภาพจึงเก็บไว้ใน seed_data แล้วคัดลอกตอน seed
    คืนรายชื่อไฟล์ที่คัดลอกใหม่
    """
    from app.services.media_service import MediaService
    src_dir = os.path.join(os.path.dirname(os.path.abspath(content.__file__)), "images")
    if not os.path.isdir(src_dir):
        return []
    dest_dir = MediaService.get_upload_dir()
    copied = []
    for name in sorted(os.listdir(src_dir)):
        if not name.lower().endswith(".png"):
            continue
        dest = os.path.join(dest_dir, name)
        if not os.path.exists(dest):
            shutil.copyfile(os.path.join(src_dir, name), dest)
            copied.append(name)
    return copied


def seed_iot101_course(instructor: User | None = None, commit: bool = True) -> dict:
    """สร้างหรืออัปเดตคอร์ส IoT 101 ทั้งหมด คืนสรุปจำนวนที่สร้าง/อัปเดต"""
    owner = _ensure_instructor(instructor)
    ensure_seed_images()
    _ensure_skills()
    category = _ensure_category()

    course = _find_course()
    created = course is None
    if created:
        course = Classroom(instructor_id=owner.user_id, title=content.COURSE["title"])
        db.session.add(course)
    # บัญชีระบบเจ้าของคอร์ส ต้องมีชื่อที่แสดง (เดิมหน้าคอร์สขึ้น "ผู้สอน: ไม่ระบุ")
    inst = course.instructor if not created else owner
    if inst is not None and inst.email == INSTRUCTOR_EMAIL:
        if inst.profile is None:
            db.session.add(UserProfile(user_id=inst.user_id, display_name="ทีมผู้สอน IoT 101"))
        elif not (inst.profile.display_name or "").strip():
            inst.profile.display_name = "ทีมผู้สอน IoT 101"
    course.title = content.COURSE["title"]
    course.description = content.COURSE["description"]
    course.category_id = category.category_id
    # สถานะเดิมจากสคริปต์รุ่นก่อนเป็น "published" ซึ่งไม่ใช่สถานะที่ระบบรู้จัก (คอร์สจึงไม่ขึ้นในรายการ)
    if course.status not in ("draft", "pending", "active", "archived"):
        course.status = "active"
    if created:
        course.status = "active"
    db.session.flush()

    summary = {"course_id": str(course.classroom_id), "created": created,
               "chapters": 0, "episodes": 0, "missions": 0, "questions": 0}

    for ch in content.CHAPTERS:
        seq = ch["seq"]
        chapter = Chapter.query.filter_by(course_id=course.classroom_id, sequence_no=seq).first()
        if not chapter:
            chapter = Chapter(course_id=course.classroom_id, sequence_no=seq, title=ch["title"])
            db.session.add(chapter)
            db.session.flush()
        chapter.title = ch["title"]
        chapter.description = ch["description"]

        lesson = pick_course_lesson(course.classroom_id, seq, ch["title"])
        if not lesson:
            lesson = Lesson(classroom_id=course.classroom_id, sequence_no=seq, title=ch["title"])
            db.session.add(lesson)
            db.session.flush()
        lesson.chapter_id = chapter.chapter_id
        lesson.title = ch["title"]
        lesson.description = ch["description"]
        if lesson.status not in ("active", "draft"):
            lesson.status = "active"

        for i, ep_data in enumerate(ch["episodes"], start=1):
            _sync_episode(lesson, i, ep_data)
            summary["episodes"] += 1
        _sync_mission(lesson, ch)
        summary["missions"] += 1
        _, n = _sync_quiz(course, lesson, seq)
        summary["questions"] += n
        summary["chapters"] += 1

    if commit:
        db.session.commit()
    return summary
