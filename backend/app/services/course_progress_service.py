# =====================================================================
# course_progress_service.py
# Phase 2 ข้อ 18–19 (UAT-039, UAT-040): ความก้าวหน้าและผลคะแนนของผู้เรียนในคอร์ส
# - gradebook(): ตารางรวมทั้งคอร์ส (ผู้เรียน x บทเรียน/แบบทดสอบ/แบบฝึกหัด)
# - learner_detail(): ความก้าวหน้ารายคน (สถานะรายบท + ประวัติการทำทุกครั้ง)
# - gradebook_csv(): ส่งออก CSV (UTF-8 BOM เปิดใน Excel ภาษาไทยได้)
# ผู้ใช้ที่เรียกต้องจัดการคอร์สได้ (ตรวจที่ route ด้วย _managed_course)
# =====================================================================
import csv
import io
import uuid

from app.extensions import db
from app.models.classroom import Classroom, Lesson
from app.models.exercise import Exercise, ExerciseAttempt
from app.models.progress import LessonProgress
from app.models.quiz import Quiz, QuizAttempt
from app.models.user import User
from app.services.course_access_service import CourseAccessService, CourseAccessError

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


class CourseProgressService:
    @staticmethod
    def _lessons(course: Classroom) -> list:
        return (
            Lesson.query.filter_by(classroom_id=course.classroom_id)
            .order_by(Lesson.sequence_no.asc(), Lesson.lesson_id.asc())
            .all()
        )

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
        lesson_rows = []
        for l in lessons:
            lp = progress.get(l.lesson_id)
            lesson_rows.append({
                "lesson_id": str(l.lesson_id),
                "title": l.title,
                "sequence_no": l.sequence_no,
                "status": lp.status if lp else "not_started",
                "completed_at": _iso(lp.completed_at) if lp else None,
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
            "lessons": lesson_rows,
            "quizzes": quiz_rows,
            "exercises": ex_rows,
        }

    @classmethod
    def gradebook_csv(cls, course: Classroom) -> str:
        data = cls.gradebook(course)
        out = io.StringIO()
        out.write("﻿")
        w = csv.writer(out)
        header = ["ชื่อ", "อีเมล", "โรงเรียน", f"บทที่เรียนจบ (จาก {data['lessons_total']})", "ความคืบหน้า (%)", "ทำกิจกรรมล่าสุด"]
        header += [f"แบบทดสอบ: {q['title']} (%)" for q in data["quizzes"]]
        header += [f"แบบฝึกหัด: {e['title']} (%)" for e in data["exercises"]]
        w.writerow(header)
        for r in data["learners"]:
            row = [r["name"], r["email"], ", ".join(s.get("name", "") if isinstance(s, dict) else str(s) for s in r["schools"]),
                   r["lessons_completed"], r["progress_percent"], r["last_activity_at"] or ""]
            for q in data["quizzes"]:
                c = r["quizzes"].get(q["quiz_id"])
                row.append("" if not c or c["best_percentage"] is None else c["best_percentage"])
            for e in data["exercises"]:
                c = r["exercises"].get(e["exercise_id"])
                row.append("" if not c or c["best_percentage"] is None else c["best_percentage"])
            w.writerow(row)
        return out.getvalue()
