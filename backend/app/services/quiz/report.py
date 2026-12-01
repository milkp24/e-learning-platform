# =====================================================================
# report.py — รายงานผลการทดสอบ (Phase 2: หน้าผลการทดสอบและ Feedback 1.4)
# quiz_stats_map(): สรุปจำนวนผู้ส่ง/ผ่าน/ไม่ผ่านของหลายแบบทดสอบ (ใช้ในรายการแบบทดสอบ)
# quiz_report():    ภาพรวม + สรุปรายบุคคล + สถิติรายข้อ ของแบบทดสอบ 1 ชุด
# ผู้เรียกต้องจัดการแบบทดสอบได้ (ผู้สอนเจ้าของคอร์สหรือผู้ดูแล)
# =====================================================================
import uuid
from collections import defaultdict

from app.extensions import db
from app.models.quiz import Quiz, QuizAttempt, QuizQuestion, QuizAnswer, QuestionOption
from app.models.user import User

FINISHED = ("completed", "submitted", "expired", "time_expired")


def _can_manage(quiz: Quiz, user: User) -> bool:
    if user.has_role("admin") or user.has_role("super_admin"):
        return True
    course = quiz.course or (quiz.lesson.classroom if quiz.lesson else None)
    return bool(course and str(course.instructor_id) == str(user.user_id))


def _finished_attempts(quiz_ids):
    if not quiz_ids:
        return []
    return QuizAttempt.query.filter(QuizAttempt.quiz_id.in_(quiz_ids), QuizAttempt.status.in_(FINISHED)).all()


def quiz_stats_map(quiz_ids: list) -> dict:
    """{quiz_id: {submissions, learners, passed, failed}} โดยนับผ่าน/ไม่ผ่านจากครั้งที่ดีที่สุดของแต่ละคน"""
    best = {}
    subs = defaultdict(int)
    for a in _finished_attempts(quiz_ids):
        subs[a.quiz_id] += 1
        passed = bool(a.result.is_passed) if a.result is not None else False
        key = (a.quiz_id, a.user_id)
        best[key] = best.get(key, False) or passed
    out = {qid: {"submissions": subs.get(qid, 0), "learners": 0, "passed": 0, "failed": 0} for qid in quiz_ids}
    for (qid, _uid), passed in best.items():
        st = out[qid]
        st["learners"] += 1
        st["passed" if passed else "failed"] += 1
    return out


def _name(user):
    p = user.profile if user else None
    if p and p.display_name:
        return p.display_name
    return user.email if user else "-"


def quiz_report(quiz_id, user: User):
    try:
        q_uuid = quiz_id if isinstance(quiz_id, uuid.UUID) else uuid.UUID(str(quiz_id))
    except (ValueError, TypeError):
        return None, "รหัสแบบทดสอบไม่ถูกต้อง", 400
    quiz = db.session.get(Quiz, q_uuid)
    if not quiz:
        return None, "ไม่พบแบบทดสอบนี้ อาจถูกลบไปแล้ว", 404
    if not _can_manage(quiz, user):
        return None, "คุณไม่มีสิทธิ์ดูผลการทดสอบของแบบทดสอบนี้", 403

    attempts = sorted(_finished_attempts([quiz.quiz_id]), key=lambda a: a.started_at or a.submitted_at)
    passing = float(quiz.condition.passing_score) if quiz.condition and quiz.condition.passing_score is not None else 70.0

    # ---------- รายบุคคล ----------
    by_user = defaultdict(list)
    for a in attempts:
        by_user[a.user_id].append(a)
    users = {u.user_id: u for u in User.query.filter(User.user_id.in_(list(by_user))).all()} if by_user else {}
    learners = []
    durations = []
    percentages = []
    for uid, atts in by_user.items():
        rows = []
        for i, a in enumerate(atts, start=1):
            pct = float(a.result.percentage) if a.result is not None and a.result.percentage is not None else None
            secs = None
            if a.started_at and a.submitted_at:
                secs = max(0, int((a.submitted_at - a.started_at).total_seconds()))
                durations.append(secs)
            if pct is not None:
                percentages.append(pct)
            rows.append({
                "attempt_id": str(a.attempt_id),
                "attempt_no": i,
                "status": a.status,
                "submitted_at": a.submitted_at.isoformat() if a.submitted_at else None,
                "percentage": pct,
                "score": float(a.result.score) if a.result is not None and a.result.score is not None else None,
                "total_score": float(a.result.total_score) if a.result is not None and a.result.total_score is not None else None,
                "is_passed": bool(a.result.is_passed) if a.result is not None else False,
                "duration_seconds": secs,
            })
        scored = [r["percentage"] for r in rows if r["percentage"] is not None]
        u = users.get(uid)
        learners.append({
            "user_id": str(uid),
            "name": _name(u),
            "email": u.email if u else None,
            "attempts_count": len(rows),
            "best_percentage": max(scored) if scored else None,
            "latest_percentage": rows[-1]["percentage"],
            "is_passed": any(r["is_passed"] for r in rows),
            "last_submitted_at": rows[-1]["submitted_at"],
            "attempts": rows,
        })
    learners.sort(key=lambda r: r["name"] or "")

    # ---------- รายข้อ ----------
    attempt_ids = [a.attempt_id for a in attempts]
    answers = QuizAnswer.query.filter(QuizAnswer.attempt_id.in_(attempt_ids)).all() if attempt_ids else []
    by_question = defaultdict(list)
    for ans in answers:
        by_question[ans.question_id].append(ans)
    questions = []
    for qq in QuizQuestion.query.filter_by(quiz_id=quiz.quiz_id).order_by(QuizQuestion.order_no.asc()).all():
        qobj = qq.question
        rows = by_question.get(qobj.question_id, [])
        correct = sum(1 for r in rows if r.is_correct)
        answered = sum(1 for r in rows if (r.option_id is not None) or (r.answer_text not in (None, "", "{}", "[]")))
        item = {
            "question_id": str(qobj.question_id),
            "order_no": qq.order_no,
            "question_text": qobj.question_text,
            "question_type": qobj.question_type,
            "points": float(qobj.points) if qobj.points is not None else 1.0,
            "correct": correct,
            "incorrect": len(attempts) - correct,
            "unanswered": max(0, len(attempts) - answered),
            "accuracy": round(correct / len(attempts) * 100, 1) if attempts else None,
        }
        if (qobj.question_type or "") in ("multiple_choice", "true_false", "image_choice", "scenario"):
            counts = defaultdict(int)
            for r in rows:
                if r.option_id:
                    counts[r.option_id] += 1
            item["options"] = [{
                "option_id": str(o.option_id),
                "option_text": o.option_text,
                "is_correct": bool(o.is_correct),
                "responses": counts.get(o.option_id, 0),
                "percent": round(counts.get(o.option_id, 0) / len(attempts) * 100, 1) if attempts else 0.0,
            } for o in QuestionOption.query.filter_by(question_id=qobj.question_id).order_by(QuestionOption.order_no.asc())]
        questions.append(item)

    passed_learners = sum(1 for l in learners if l["is_passed"])
    course = quiz.course or (quiz.lesson.classroom if quiz.lesson else None)
    return {
        "quiz": {
            **quiz.to_dict(include_condition=True),
            "course_title": course.title if course else None,
            "lesson_title": quiz.lesson.title if quiz.lesson else None,
            "questions_count": len(questions),
        },
        "summary": {
            "submissions": len(attempts),
            "learners": len(learners),
            "passed": passed_learners,
            "failed": len(learners) - passed_learners,
            "pass_rate": round(passed_learners / len(learners) * 100, 1) if learners else None,
            "average_percentage": round(sum(percentages) / len(percentages), 1) if percentages else None,
            "average_duration_seconds": int(sum(durations) / len(durations)) if durations else None,
            "passing_score": passing,
        },
        "learners": learners,
        "questions": questions,
    }, "ok", 200
