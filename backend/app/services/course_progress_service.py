# =====================================================================
# course_progress_service.py
# Phase 2 ข้อ 18–19 (UAT-039, UAT-040): ความก้าวหน้าและผลคะแนนของผู้เรียนในคอร์ส
# - gradebook(): ตารางรวมทั้งคอร์ส (ผู้เรียน x บทเรียน/แบบทดสอบ/แบบฝึกหัด)
# - learner_detail(): ความก้าวหน้ารายคน (สถานะรายบท + ประวัติการทำทุกครั้ง)
# - gradebook_csv(): ส่งออก CSV (UTF-8 BOM เปิดใน Excel ภาษาไทยได้)
# - grant_quiz_waiver() / revoke_quiz_waiver(): ผู้สอนปลดล็อกบทถัดไปให้ผู้เรียนรายคน
#   โดยไม่ต้องสอบแบบทดสอบท้ายบทผ่าน (คอร์สที่ require_quiz_pass)
# ผู้ใช้ที่เรียกต้องจัดการคอร์สได้ (ตรวจที่ route ด้วย _managed_course)
# =====================================================================
import csv
import io
import uuid

from app.extensions import db
from app.models.classroom import Classroom, Lesson
from app.models.exercise import Exercise, ExerciseAttempt
from app.models.progress import LessonProgress, LessonQuizWaiver
from app.models.quiz import Quiz, QuizAttempt
from app.models.user import User
from app.services.course_access_service import CourseAccessService, CourseAccessError
from app.services.audit_helper import record_audit

FINISHED_QUIZ = ("completed", "submitted", "expired", "time_expired")
FINISHED_EXERCISE = ("completed", "expired")


def _iso(dt):
    return dt.isoformat() if dt else None


def _pct(score, total):
    try:
        total = float(total or 0)
        return round(float(score or 0) / total * 100, 2) if total > 0 else None
    except (TypeError, ValueError):
        return None


def _thai_time_text(iso_text):
    """เวลาใน CSV เป็นเวลาไทย อ่านง่าย (เช่น 2026-12-08 21:04) แทนรูปแบบ ISO ที่เป็นเวลา UTC"""
    if not iso_text:
        return ""
    from datetime import datetime, timedelta, timezone
    try:
        dt = datetime.fromisoformat(str(iso_text))
    except ValueError:
        return str(iso_text)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone(timedelta(hours=7))).strftime("%Y-%m-%d %H:%M")


class CourseProgressService:
    @staticmethod
    def _lessons(course: Classroom) -> list:
        # นับเฉพาะบทที่ผู้เรียนเห็น (ไม่รวมฉบับร่าง) ให้ตรงกับลำดับการปลดล็อก
        from app.services.lesson_service import LessonService
        return LessonService.get_learner_lessons(course.classroom_id)

    @staticmethod
    def _quizzes(course: Classroom, lesson_ids: list) -> list:
        q = Quiz.query.filter(
            (Quiz.course_id == course.classroom_id) | (Quiz.lesson_id.in_(lesson_ids) if lesson_ids else False)
        )
        return q.order_by(Quiz.created_at.asc()).all()

    @staticmethod
    def _exercises(lesson_ids: list) -> list:
        if not lesson_ids:
            return []
        return Exercise.query.filter(Exercise.lesson_id.in_(lesson_ids)).order_by(Exercise.created_at.asc()).all()

    @staticmethod
    def _learner_rows(course: Classroom) -> list:
        """ผู้เรียนชุดเดียวกับแท็บ "ผู้เรียน" (ไม่รวมผู้สอนและคนที่ถูกยกเว้น)"""
        data = CourseAccessService.list_learners(course)
        return [r for r in data["learners"] if r["source"] != "excluded" and r["course_role"] != "instructor"]

    @classmethod
    def gradebook(cls, course: Classroom) -> dict:
        lessons = cls._lessons(course)
        lesson_ids = [l.lesson_id for l in lessons]
        quizzes = cls._quizzes(course, lesson_ids)
        exercises = cls._exercises(lesson_ids)
        learners = cls._learner_rows(course)
        user_ids = [uuid.UUID(r["user_id"]) for r in learners]

        completed = {}
        if user_ids and lesson_ids:
            for lp in LessonProgress.query.filter(
                LessonProgress.user_id.in_(user_ids), LessonProgress.lesson_id.in_(lesson_ids)
            ):
                if lp.status == "completed":
                    completed.setdefault(lp.user_id, set()).add(lp.lesson_id)

        # แบบทดสอบ: คะแนนดีที่สุด (เปอร์เซ็นต์) และจำนวนครั้งที่ส่ง
        quiz_stats = {}
        last_activity = {}
        if user_ids and quizzes:
            attempts = QuizAttempt.query.filter(
                QuizAttempt.quiz_id.in_([q.quiz_id for q in quizzes]),
                QuizAttempt.user_id.in_(user_ids),
                QuizAttempt.status.in_(FINISHED_QUIZ),
            ).all()
            for a in attempts:
                key = (a.user_id, a.quiz_id)
                st = quiz_stats.setdefault(key, {"attempts": 0, "best": None, "passed": False})
                st["attempts"] += 1
                if a.result is not None:
                    pct = float(a.result.percentage or 0)
                    st["best"] = pct if st["best"] is None else max(st["best"], pct)
                    st["passed"] = st["passed"] or bool(a.result.is_passed)
                if a.submitted_at and (a.user_id not in last_activity or a.submitted_at > last_activity[a.user_id]):
                    last_activity[a.user_id] = a.submitted_at

        # แบบฝึกหัด: คะแนนดีที่สุด (เปอร์เซ็นต์ของคะแนนเต็ม) และจำนวนครั้งที่ส่ง
        ex_total = {e.exercise_id: e.total_score for e in exercises}
        ex_stats = {}
        if user_ids and exercises:
            attempts = ExerciseAttempt.query.filter(
                ExerciseAttempt.exercise_id.in_(list(ex_total)),
                ExerciseAttempt.user_id.in_(user_ids),
                ExerciseAttempt.status.in_(FINISHED_EXERCISE),
            ).all()
            for a in attempts:
                key = (a.user_id, a.exercise_id)
                st = ex_stats.setdefault(key, {"attempts": 0, "best": None})
                st["attempts"] += 1
                pct = _pct(a.score, ex_total.get(a.exercise_id))
                if pct is not None:
                    st["best"] = pct if st["best"] is None else max(st["best"], pct)
                if a.submitted_at and (a.user_id not in last_activity or a.submitted_at > last_activity[a.user_id]):
                    last_activity[a.user_id] = a.submitted_at

        total_lessons = len(lessons)
        rows = []
        for r in learners:
            uid = uuid.UUID(r["user_id"])
            done = len(completed.get(uid, set()))
            quiz_cells = {}
            for q in quizzes:
                st = quiz_stats.get((uid, q.quiz_id))
                quiz_cells[str(q.quiz_id)] = (
                    {"best_percentage": st["best"], "attempts": st["attempts"], "is_passed": st["passed"]} if st else None
                )
            ex_cells = {}
            for e in exercises:
                st = ex_stats.get((uid, e.exercise_id))
                ex_cells[str(e.exercise_id)] = {"best_percentage": st["best"], "attempts": st["attempts"]} if st else None
            rows.append({
                "user_id": r["user_id"],
                "name": r["name"],
                "email": r["email"],
                "schools": r.get("schools", []),
                "grades": r.get("grades", []),
                # ลงทะเบียนเข้าคอร์สแล้ว (นับเป็น "สมาชิก" ในหน้าคอร์ส) หรือมีสิทธิ์จากโรงเรียน/เพิ่มรายคนแต่ยังไม่ลงทะเบียน
                "is_enrolled": bool(r.get("is_enrolled")),
                "access_source": r.get("source"),
                "lessons_completed": done,
                "progress_percent": round(done / total_lessons * 100, 1) if total_lessons else 0.0,
                "last_activity_at": _iso(last_activity.get(uid)),
                "quizzes": quiz_cells,
                "exercises": ex_cells,
            })
        rows.sort(key=lambda x: x["name"] or "")

        return {
            "course": {"classroom_id": str(course.classroom_id), "title": course.title},
            "lessons_total": total_lessons,
            "quizzes": [
                {"quiz_id": str(q.quiz_id), "title": q.title,
                 "lesson_id": str(q.lesson_id) if q.lesson_id else None,
                 "passing_score": float(q.condition.passing_score) if q.condition and q.condition.passing_score is not None else 70.0}
                for q in quizzes
            ],
            "exercises": [
                {"exercise_id": str(e.exercise_id), "title": e.title, "lesson_id": str(e.lesson_id),
                 "total_score": float(e.total_score or 0), "status": e.status}
                for e in exercises
            ],
            "learners": rows,
        }

    @classmethod
    def learner_detail(cls, course: Classroom, user_id) -> dict:
        try:
            uid = uuid.UUID(str(user_id))
        except (ValueError, TypeError):
            raise CourseAccessError("รหัสผู้เรียนไม่ถูกต้อง", 400)
        if not any(r["user_id"] == str(uid) for r in cls._learner_rows(course)):
            raise CourseAccessError("ไม่พบผู้เรียนคนนี้ในคอร์ส", 404)
        user = db.session.get(User, uid)

        lessons = cls._lessons(course)
        lesson_ids = [l.lesson_id for l in lessons]
        progress = {
            lp.lesson_id: lp
            for lp in LessonProgress.query.filter(LessonProgress.user_id == uid, LessonProgress.lesson_id.in_(lesson_ids))
        } if lesson_ids else {}
        from app.services.lesson_service import LessonService
        gates = LessonService.get_quiz_gates(course, user, lesson_ids)
        waivers = {
            w.lesson_id: w
            for w in LessonQuizWaiver.query.filter(
                LessonQuizWaiver.user_id == uid, LessonQuizWaiver.lesson_id.in_(lesson_ids)
            )
        } if lesson_ids else {}
        locks = LessonService.compute_learner_locks(course, user, lessons)
        lesson_rows = []
        for l in lessons:
            lp = progress.get(l.lesson_id)
            gate = gates.get(l.lesson_id)
            w = waivers.get(l.lesson_id)
            lesson_rows.append({
                "lesson_id": str(l.lesson_id),
                "title": l.title,
                "sequence_no": l.sequence_no,
                "status": lp.status if lp else "not_started",
                "completed_at": _iso(lp.completed_at) if lp else None,
                "is_locked": not locks[l.lesson_id]["unlocked"],
                "lock_reason": locks[l.lesson_id]["reason"],
                # แบบทดสอบท้ายบท (None = บทนี้ไม่มี) พร้อมข้อมูลการปลดล็อกโดยผู้สอน
                "quiz_gate": None if not gate else {
                    **gate,
                    "waiver": None if not w else {
                        "granted_by": CourseAccessService._name(db.session.get(User, w.granted_by)) if w.granted_by else None,
                        "reason": w.reason,
                        "created_at": _iso(w.created_at),
                    },
                },
            })
        done = sum(1 for r in lesson_rows if r["status"] == "completed")

        quizzes = cls._quizzes(course, lesson_ids)
        quiz_rows = []
        for q in quizzes:
            atts = (
                QuizAttempt.query.filter(QuizAttempt.quiz_id == q.quiz_id, QuizAttempt.user_id == uid)
                .order_by(QuizAttempt.started_at.asc()).all()
            )
            quiz_rows.append({
                "quiz_id": str(q.quiz_id),
                "title": q.title,
                "attempts": [{
                    "attempt_id": str(a.attempt_id),
                    "status": a.status,
                    "started_at": _iso(a.started_at),
                    "submitted_at": _iso(a.submitted_at),
                    "percentage": float(a.result.percentage) if a.result is not None and a.result.percentage is not None else None,
                    "is_passed": bool(a.result.is_passed) if a.result is not None else None,
                } for a in atts],
            })

        ex_rows = []
        for e in cls._exercises(lesson_ids):
            atts = (
                ExerciseAttempt.query.filter(ExerciseAttempt.exercise_id == e.exercise_id, ExerciseAttempt.user_id == uid)
                .order_by(ExerciseAttempt.started_at.asc()).all()
            )
            ex_rows.append({
                "exercise_id": str(e.exercise_id),
                "title": e.title,
                "total_score": float(e.total_score or 0),
                "attempts": [{
                    "attempt_id": str(a.attempt_id),
                    "status": a.status,
                    "started_at": _iso(a.started_at),
                    "submitted_at": _iso(a.submitted_at),
                    "score": float(a.score) if a.score is not None else None,
                    "percentage": _pct(a.score, e.total_score) if a.status in FINISHED_EXERCISE else None,
                } for a in atts],
            })

        return {
            "learner": {"user_id": str(uid), "name": CourseAccessService._name(user), "email": user.email},
            "lessons_total": len(lesson_rows),
            "lessons_completed": done,
            "progress_percent": round(done / len(lesson_rows) * 100, 1) if lesson_rows else 0.0,
            "require_quiz_pass": bool(course.require_quiz_pass),
            "lessons": lesson_rows,
            "quizzes": quiz_rows,
            "exercises": ex_rows,
        }

    @classmethod
    def _waiver_target(cls, course: Classroom, user_id, lesson_id) -> tuple[uuid.UUID, Lesson]:
        try:
            uid = uuid.UUID(str(user_id))
            lid = uuid.UUID(str(lesson_id))
        except (ValueError, TypeError):
            raise CourseAccessError("รหัสผู้เรียนหรือบทเรียนไม่ถูกต้อง", 400)
        if not any(r["user_id"] == str(uid) for r in cls._learner_rows(course)):
            raise CourseAccessError("ไม่พบผู้เรียนคนนี้ในคอร์ส", 404)
        lesson = db.session.get(Lesson, lid)
        if not lesson or lesson.classroom_id != course.classroom_id:
            raise CourseAccessError("ไม่พบบทเรียนนี้ในคอร์ส", 404)
        return uid, lesson

    @classmethod
    def grant_quiz_waiver(cls, course: Classroom, actor: User, user_id, data: dict | None) -> dict:
        """ปลดล็อกบทถัดไปให้ผู้เรียนรายคน โดยไม่ต้องสอบแบบทดสอบท้ายบทของ lesson_id ให้ผ่าน"""
        data = data or {}
        uid, lesson = cls._waiver_target(course, user_id, data.get("lesson_id"))
        from app.services.lesson_service import LessonService
        if lesson.lesson_id not in LessonService.get_quiz_gates(course, None, [lesson.lesson_id]):
            raise CourseAccessError("บทนี้ไม่มีแบบทดสอบท้ายบท จึงไม่ต้องปลดล็อก", 400)
        reason = data.get("reason")
        if reason is not None and not isinstance(reason, str):
            raise CourseAccessError("เหตุผลต้องเป็นข้อความ", 400)
        reason = (reason or "").strip()[:500] or None

        waiver = LessonQuizWaiver.query.filter_by(user_id=uid, lesson_id=lesson.lesson_id).first()
        if not waiver:
            waiver = LessonQuizWaiver(user_id=uid, lesson_id=lesson.lesson_id)
            db.session.add(waiver)
        waiver.granted_by = actor.user_id
        waiver.reason = reason
        record_audit(actor, "LESSON_QUIZ_WAIVED", "lesson", lesson.lesson_id, {
            "course_id": str(course.classroom_id), "learner_id": str(uid), "reason": reason,
        })
        db.session.commit()
        return {"message": f"ปลดล็อกบทถัดไปจาก \"{lesson.title}\" ให้ผู้เรียนแล้ว"}

    @classmethod
    def revoke_quiz_waiver(cls, course: Classroom, actor: User, user_id, lesson_id) -> dict:
        uid, lesson = cls._waiver_target(course, user_id, lesson_id)
        waiver = LessonQuizWaiver.query.filter_by(user_id=uid, lesson_id=lesson.lesson_id).first()
        if not waiver:
            raise CourseAccessError("ผู้เรียนคนนี้ไม่ได้ถูกปลดล็อกบทนี้ไว้", 404)
        db.session.delete(waiver)
        record_audit(actor, "LESSON_QUIZ_WAIVER_REVOKED", "lesson", lesson.lesson_id, {
            "course_id": str(course.classroom_id), "learner_id": str(uid),
        })
        db.session.commit()
        return {"message": "ยกเลิกการปลดล็อกแล้ว ผู้เรียนต้องสอบให้ผ่านก่อนเข้าบทถัดไป"}

    @classmethod
    def gradebook_csv(cls, course: Classroom) -> str:
        data = cls.gradebook(course)
        out = io.StringIO()
        out.write("﻿")
        w = csv.writer(out)
        header = ["ชื่อ", "อีเมล", "โรงเรียน", f"บทที่เรียนจบ (จาก {data['lessons_total']})", "ความคืบหน้า (%)", "ทำกิจกรรมล่าสุด (เวลาไทย)"]
        header += [f"แบบทดสอบ: {q['title']} (%)" for q in data["quizzes"]]
        header += [f"แบบฝึกหัด: {e['title']} (%)" for e in data["exercises"]]
        w.writerow(header)
        for r in data["learners"]:
            row = [r["name"], r["email"], ", ".join(s.get("name", "") if isinstance(s, dict) else str(s) for s in r["schools"]),
                   r["lessons_completed"], r["progress_percent"], _thai_time_text(r["last_activity_at"])]
            for q in data["quizzes"]:
                c = r["quizzes"].get(q["quiz_id"])
                row.append("" if not c or c["best_percentage"] is None else c["best_percentage"])
            for e in data["exercises"]:
                c = r["exercises"].get(e["exercise_id"])
                row.append("" if not c or c["best_percentage"] is None else c["best_percentage"])
            w.writerow(row)
        return out.getvalue()


def my_results(user: User) -> dict:
    """
    Phase 2 (เมนู "ผลการเรียนของฉัน"): ผลแบบทดสอบและแบบฝึกหัดทุกชุดที่ผู้ใช้เคยส่ง
    เฉพาะของตัวเองเท่านั้น เรียงจากส่งล่าสุด
    """
    quiz_rows = {}
    for a in QuizAttempt.query.filter(QuizAttempt.user_id == user.user_id, QuizAttempt.status.in_(FINISHED_QUIZ)):
        r = quiz_rows.setdefault(a.quiz_id, {"attempts": 0, "best": None, "latest": None, "latest_at": None, "passed": False})
        r["attempts"] += 1
        pct = float(a.result.percentage) if a.result is not None and a.result.percentage is not None else None
        if pct is not None:
            r["best"] = pct if r["best"] is None else max(r["best"], pct)
        r["passed"] = r["passed"] or bool(a.result is not None and a.result.is_passed)
        if a.submitted_at and (r["latest_at"] is None or a.submitted_at > r["latest_at"]):
            r["latest_at"], r["latest"] = a.submitted_at, pct
    quizzes = {q.quiz_id: q for q in Quiz.query.filter(Quiz.quiz_id.in_(list(quiz_rows)))} if quiz_rows else {}
    quiz_items = []
    for qid, r in quiz_rows.items():
        q = quizzes.get(qid)
        if not q:
            continue
        course = q.course or (q.lesson.classroom if q.lesson else None)
        cond = q.condition
        quiz_items.append({
            "quiz_id": str(qid), "title": q.title,
            "course_id": str(course.classroom_id) if course else None, "course_title": course.title if course else None,
            "lesson_title": q.lesson.title if q.lesson else None,
            "attempts": r["attempts"], "max_attempts": cond.max_attempts if cond else None,
            "best_percentage": r["best"], "latest_percentage": r["latest"], "is_passed": r["passed"],
            "passing_score": float(cond.passing_score) if cond and cond.passing_score is not None else 70.0,
            "last_submitted_at": _iso(r["latest_at"]),
        })

    ex_rows = {}
    for a in ExerciseAttempt.query.filter(ExerciseAttempt.user_id == user.user_id, ExerciseAttempt.status.in_(FINISHED_EXERCISE)):
        r = ex_rows.setdefault(a.exercise_id, {"attempts": 0, "best": None, "latest_at": None, "xp": 0})
        r["attempts"] += 1
        r["xp"] += int(a.xp_earned or 0)
        r["best"] = float(a.score or 0) if r["best"] is None else max(r["best"], float(a.score or 0))
        if a.submitted_at and (r["latest_at"] is None or a.submitted_at > r["latest_at"]):
            r["latest_at"] = a.submitted_at
    exercises = {e.exercise_id: e for e in Exercise.query.filter(Exercise.exercise_id.in_(list(ex_rows)))} if ex_rows else {}
    ex_items = []
    for eid, r in ex_rows.items():
        e = exercises.get(eid)
        if not e:
            continue
        lesson = e.lesson
        course = lesson.classroom if lesson else None
        pct = _pct(r["best"], e.total_score)
        ex_items.append({
            "exercise_id": str(eid), "title": e.title,
            "course_id": str(course.classroom_id) if course else None, "course_title": course.title if course else None,
            "lesson_title": lesson.title if lesson else None,
            "attempts": r["attempts"], "best_score": r["best"], "total_score": float(e.total_score or 0),
            "best_percentage": pct, "is_passed": pct is not None and pct >= 50.0, "xp_earned": r["xp"],
            "last_submitted_at": _iso(r["latest_at"]),
        })

    key = lambda x: x["last_submitted_at"] or ""
    quiz_items.sort(key=key, reverse=True)
    ex_items.sort(key=key, reverse=True)
    scored = [q["best_percentage"] for q in quiz_items if q["best_percentage"] is not None]
    return {
        "summary": {
            "quizzes_taken": len(quiz_items),
            "quizzes_passed": sum(1 for q in quiz_items if q["is_passed"]),
            "average_best_percentage": round(sum(scored) / len(scored), 1) if scored else None,
            "exercises_done": len(ex_items),
            "xp_from_exercises": sum(e["xp_earned"] for e in ex_items),
        },
        "quizzes": quiz_items,
        "exercises": ex_items,
    }
