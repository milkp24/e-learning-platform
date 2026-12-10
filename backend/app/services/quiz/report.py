# =====================================================================
# report.py — รายงานผลการทดสอบ (หน้า ผลการทดสอบ / Quiz Results)
# quiz_stats_map(): สรุปจำนวนส่ง/ผู้ทำ/ผ่าน/ไม่ผ่านของหลายแบบทดสอบ (ใช้ในรายการแบบทดสอบ)
# quiz_report():    ภาพรวม + รายบุคคล + รายข้อ ของแบบทดสอบ 1 ชุด
#
# กติกาการคำนวณ (ใช้ร่วมกันทั้งสองฟังก์ชัน — ทดสอบไว้ใน tests/test_quiz_results_report.py):
# - "ส่ง" (submission) = ครั้งที่ตรวจแล้วและมีผลคะแนน (QuizResult) เท่านั้น
#   ครั้งที่หมดเวลาโดยไม่ได้ส่ง (status expired/time_expired ไม่มีผลคะแนน) นับแยกเป็น expired
# - ผู้ทำแบบทดสอบ = ผู้เรียนไม่ซ้ำที่มีครั้งที่จบแล้ว (ส่งหรือหมดเวลา)
# - ผ่าน = มีอย่างน้อย 1 ครั้งที่ผ่าน, ไม่ผ่าน = ผู้ทำที่เหลือ
# - คะแนนเฉลี่ย/เวลาเฉลี่ย = เฉลี่ยจากทุกครั้งที่ส่ง ถ้าไม่มีข้อมูลคืน None (หน้าเว็บแสดง "-")
# - ครั้งที่ดีที่สุดของผู้เรียน = เปอร์เซ็นต์สูงสุด ถ้าเท่ากันเลือกครั้งล่าสุด
# ผู้เรียกต้องจัดการแบบทดสอบได้: ผู้สอนเจ้าของคอร์ส, ผู้ดูแลที่มีสิทธิ์ quizzes.view, หรือ Super Admin
# =====================================================================
import uuid
from collections import defaultdict

from app.extensions import db
from app.models.quiz import Quiz, QuizAttempt, QuizQuestion, QuizAnswer, QuestionOption
from app.models.user import User

FINISHED = ("completed", "submitted", "expired", "time_expired")
CHOICE_TYPES = ("multiple_choice", "true_false", "image_choice", "scenario")
PERM_VIEW_RESULTS = "quizzes.view"
DEFAULT_PASSING_SCORE = 70.0


# ---------------------------------------------------------------------
# ฟังก์ชันคำนวณล้วน (ไม่แตะฐานข้อมูล) — รับ list ของ dict ที่มาจาก _attempt_row
# ---------------------------------------------------------------------
def _avg(values, digits=1):
    vals = [v for v in values if v is not None]
    if not vals:
        return None
    return round(sum(vals) / len(vals), digits)


def summarize(rows: list) -> dict:
    """สรุปภาพรวมจากรายการครั้งที่ทำ (แต่ละ row ต้องมี user_id, graded, is_passed, percentage, score, duration_seconds)"""
    graded = [r for r in rows if r["graded"]]
    learners = {r["user_id"] for r in rows}
    passed_users = {r["user_id"] for r in graded if r["is_passed"]}
    avg_secs = _avg([r["duration_seconds"] for r in graded], digits=0)
    return {
        "submissions": len(graded),
        "expired_attempts": len(rows) - len(graded),
        "learners": len(learners),
        "passed": len(passed_users),
        "failed": len(learners) - len(passed_users),
        "pass_rate": round(len(passed_users) / len(learners) * 100, 1) if learners else None,
        "average_percentage": _avg([r["percentage"] for r in graded]),
        "average_score": _avg([r["score"] for r in graded], digits=2),
        "average_duration_seconds": int(avg_secs) if avg_secs is not None else None,
    }


def pick_best(rows: list):
    """ครั้งที่ดีที่สุด: เฉพาะครั้งที่ส่งและมีเปอร์เซ็นต์ เลือกเปอร์เซ็นต์สูงสุด ถ้าเท่ากันเลือกครั้งหลังสุด"""
    best = None
    for r in rows:
        if not r["graded"] or r["percentage"] is None:
            continue
        if best is None or r["percentage"] >= best["percentage"]:
            best = r
    return best


def question_stats(graded_count: int, answers: list) -> dict:
    """สถิติรายข้อ: answers = [{user_id, answered, is_correct}] ของครั้งที่ส่งแล้วเท่านั้น
    - answered: จำนวนครั้งที่ตอบข้อนี้, respondents: ผู้เรียนไม่ซ้ำที่ตอบ
    - incorrect = ตอบแต่ผิด, unanswered = ส่งแล้วแต่ไม่ได้ตอบข้อนี้
    - accuracy = ตอบถูก / จำนวนครั้งที่ส่ง (ไม่ได้ตอบนับเป็นไม่ได้คะแนน)"""
    answered_rows = [a for a in answers if a["answered"]]
    correct = sum(1 for a in answered_rows if a["is_correct"])
    answered = len(answered_rows)
    return {
        "answered": answered,
        "respondents": len({a["user_id"] for a in answered_rows}),
        "correct": correct,
        "incorrect": answered - correct,
        "unanswered": max(0, graded_count - answered),
        "accuracy": round(correct / graded_count * 100, 1) if graded_count else None,
    }


# ---------------------------------------------------------------------
# ดึงข้อมูล
# ---------------------------------------------------------------------
def _can_manage(quiz: Quiz, user: User) -> bool:
    if user.has_role("super_admin"):
        return True
    if user.has_role("admin"):
        return user.has_permission(PERM_VIEW_RESULTS)
    course = quiz.course or (quiz.lesson.classroom if quiz.lesson else None)
    return bool(course and str(course.instructor_id) == str(user.user_id))


def _is_staff_attempt(a: QuizAttempt) -> bool:
    """รอบที่อาจารย์เจ้าของคอร์สหรือผู้ดูแลระบบลองทำ (ไม่ใช่ผลของผู้เรียน จึงไม่นับในสถิติ/รายงาน)"""
    u = a.user
    if u is not None and (u.has_role("admin") or u.has_role("super_admin")):
        return True
    quiz = a.quiz
    course = quiz.course or (quiz.lesson.classroom if quiz and quiz.lesson else None) if quiz else None
    return bool(course and str(course.instructor_id) == str(a.user_id))


def _finished_attempts(quiz_ids):
    """ครั้งที่ทำเสร็จแล้วของผู้เรียน (ตัดรอบที่ผู้สอนเจ้าของคอร์ส/ผู้ดูแลลองทำออก)"""
    if not quiz_ids:
        return []
    rows = QuizAttempt.query.filter(QuizAttempt.quiz_id.in_(quiz_ids), QuizAttempt.status.in_(FINISHED)).all()
    return [a for a in rows if not _is_staff_attempt(a)]


def _num(v):
    return float(v) if v is not None else None


def _attempt_row(a: QuizAttempt) -> dict:
    res = a.result
    graded = res is not None
    secs = None
    if graded and a.started_at and a.submitted_at:
        secs = max(0, int((a.submitted_at - a.started_at).total_seconds()))
    return {
        "attempt_id": str(a.attempt_id),
        "user_id": str(a.user_id),
        "status": a.status,
        "graded": graded,
        "submitted_at": a.submitted_at.isoformat() if a.submitted_at else None,
        "percentage": _num(res.percentage) if graded else None,
        "score": _num(res.score) if graded else None,
        "total_score": _num(res.total_score) if graded else None,
        "is_passed": bool(res.is_passed) if graded else False,
        "duration_seconds": secs,
    }


def quiz_stats_map(quiz_ids: list) -> dict:
    """{quiz_id: {submissions, learners, passed, failed}} ใช้กติกาเดียวกับ quiz_report"""
    rows_by_quiz = defaultdict(list)
    for a in _finished_attempts(quiz_ids):
        rows_by_quiz[a.quiz_id].append(_attempt_row(a))
    out = {}
    for qid in quiz_ids:
        rows = rows_by_quiz.get(qid, [])
        s = summarize(rows)
        out[qid] = {k: s[k] for k in ("submissions", "learners", "passed", "failed")}
        # รหัสผู้เรียน (ไม่ซ้ำ) ให้หน้ารวมนับคนข้ามหลายชุดได้โดยไม่นับคนเดียวซ้ำ (ส่งเฉพาะผู้ดูแล/ผู้สอน)
        out[qid]["learner_ids"] = sorted({r["user_id"] for r in rows})
        out[qid]["passed_user_ids"] = sorted({r["user_id"] for r in rows if r["graded"] and r["is_passed"]})
    return out


def _name(user):
    p = user.profile if user else None
    if p and p.display_name:
        return p.display_name
    if p and (p.first_name or p.last_name):
        return f"{p.first_name or ''} {p.last_name or ''}".strip()
    return user.email if user else "-"


def _answered(ans: QuizAnswer) -> bool:
    return (ans.option_id is not None) or (ans.answer_text not in (None, "", "{}", "[]"))


def _answer_display(ans: QuizAnswer, q_type: str, options: list):
    from app.services.quiz.attempts import _answer_text_display
    if not _answered(ans):
        return None
    if q_type in CHOICE_TYPES and ans.option_id is not None:
        opt = next((o for o in options if o.option_id == ans.option_id), None)
        if opt is not None:
            return opt.option_text or opt.image_url
    return _answer_text_display(q_type, ans.answer_text, options)


def quiz_report(quiz_id, user: User):
    from app.services.quiz.attempts import correct_answer_display_for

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
    passing = _num(quiz.condition.passing_score) if quiz.condition and quiz.condition.passing_score is not None else DEFAULT_PASSING_SCORE

    quiz_questions = QuizQuestion.query.filter_by(quiz_id=quiz.quiz_id).order_by(QuizQuestion.order_no.asc()).all()
    attempt_ids = [a.attempt_id for a in attempts]
    answers = QuizAnswer.query.filter(QuizAnswer.attempt_id.in_(attempt_ids)).all() if attempt_ids else []
    answers_by_attempt = defaultdict(list)
    for ans in answers:
        answers_by_attempt[ans.attempt_id].append(ans)

    # ---------- รายครั้ง (เลขครั้งที่นับแยกต่อผู้เรียน) ----------
    rows = []
    rows_by_user = defaultdict(list)
    for a in attempts:
        r = _attempt_row(a)
        r["attempt_no"] = len(rows_by_user[r["user_id"]]) + 1
        if r["graded"]:
            r["correct_count"] = sum(1 for x in answers_by_attempt.get(a.attempt_id, []) if x.is_correct)
            r["question_count"] = len(quiz_questions)
        else:
            r["correct_count"] = None
            r["question_count"] = None
        rows.append(r)
        rows_by_user[r["user_id"]].append(r)
    row_by_attempt = {r["attempt_id"]: r for r in rows}

    users = {}
    if rows_by_user:
        user_uuids = [uuid.UUID(uid) for uid in rows_by_user]
        users = {str(u.user_id): u for u in User.query.filter(User.user_id.in_(user_uuids)).all()}

    # ---------- รายบุคคล ----------
    learners = []
    for uid, urows in rows_by_user.items():
        u = users.get(uid)
        best = pick_best(urows)
        latest_graded = next((r for r in reversed(urows) if r["graded"]), None)
        learners.append({
            "user_id": uid,
            "name": _name(u),
            "email": u.email if u else None,
            "attempts_count": len(urows),
            "graded_count": sum(1 for r in urows if r["graded"]),
            "is_passed": any(r["is_passed"] for r in urows),
            "best_attempt_id": best["attempt_id"] if best else None,
            "best_attempt_no": best["attempt_no"] if best else None,
            "best_score": best["score"] if best else None,
            "best_total_score": best["total_score"] if best else None,
            "best_percentage": best["percentage"] if best else None,
            "best_duration_seconds": best["duration_seconds"] if best else None,
            "best_submitted_at": best["submitted_at"] if best else None,
            "latest_percentage": latest_graded["percentage"] if latest_graded else None,
            "last_submitted_at": urows[-1]["submitted_at"],
            "attempts": [{k: v for k, v in r.items() if k != "user_id"} for r in urows],
        })
    learners.sort(key=lambda r: (r["name"] or "").lower())

    # ---------- รายข้อ (นับเฉพาะครั้งที่ส่งแล้ว) ----------
    graded_ids = {a.attempt_id for a in attempts if a.result is not None}
    graded_count = len(graded_ids)
    by_question = defaultdict(list)
    for ans in answers:
        if ans.attempt_id in graded_ids:
            by_question[ans.question_id].append(ans)

    questions = []
    for qq in quiz_questions:
        qobj = qq.question
        q_type = (qobj.question_type or "multiple_choice").lower()
        options = QuestionOption.query.filter_by(question_id=qobj.question_id).order_by(QuestionOption.order_no.asc()).all()
        q_answers = by_question.get(qobj.question_id, [])
        stats = question_stats(graded_count, [
            {"user_id": str(row_by_attempt[str(x.attempt_id)]["user_id"]) if str(x.attempt_id) in row_by_attempt else None,
             "answered": _answered(x), "is_correct": bool(x.is_correct)}
            for x in q_answers
        ])
        responses = []
        for x in q_answers:
            r = row_by_attempt.get(str(x.attempt_id))
            if not r:
                continue
            u = users.get(r["user_id"])
            responses.append({
                "attempt_id": r["attempt_id"],
                "user_id": r["user_id"],
                "name": _name(u),
                "email": u.email if u else None,
                "attempt_no": r["attempt_no"],
                "submitted_at": r["submitted_at"],
                "answer": _answer_display(x, q_type, options),
                "is_correct": bool(x.is_correct),
                # คะแนนที่ได้จริงของข้อนี้ (รองรับคะแนนบางส่วน) คำตอบเก่าไม่มีค่า = None
                "score": _num(x.earned_score) if getattr(x, "earned_score", None) is not None else None,
            })
        responses.sort(key=lambda z: ((z["name"] or "").lower(), z["attempt_no"]))
        item = {
            "question_id": str(qobj.question_id),
            "order_no": qq.order_no,
            "question_text": qobj.question_text,
            "question_type": q_type,
            "points": _num(qobj.points) if qobj.points is not None else 1.0,
            "correct_answer": correct_answer_display_for(qobj, q_type, options),
            **stats,
            "responses": responses,
        }
        if q_type in CHOICE_TYPES:
            counts = defaultdict(int)
            for x in q_answers:
                if x.option_id:
                    counts[x.option_id] += 1
            item["options"] = [{
                "option_id": str(o.option_id),
                "option_text": o.option_text or o.image_url,
                "is_correct": bool(o.is_correct),
                "responses": counts.get(o.option_id, 0),
                "percent": round(counts.get(o.option_id, 0) / graded_count * 100, 1) if graded_count else 0.0,
            } for o in options]
        questions.append(item)

    course = quiz.course or (quiz.lesson.classroom if quiz.lesson else None)
    summary = summarize(rows)
    summary["passing_score"] = passing
    summary["total_points"] = round(sum(q["points"] for q in questions), 2) if questions else None
    return {
        "quiz": {
            **quiz.to_dict(include_condition=True),
            "course_title": course.title if course else None,
            "lesson_title": quiz.lesson.title if quiz.lesson else None,
            "questions_count": len(questions),
        },
        "summary": summary,
        "learners": learners,
        "questions": questions,
    }, "ok", 200
