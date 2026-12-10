# =====================================================================
# test_quiz_results_report.py — หน้า ผลการทดสอบ (Quiz Results)
# 1) Unit test ฟังก์ชันคำนวณล้วนใน app/services/quiz/report.py
#    summarize / pick_best / question_stats
# 2) API test GET /api/v1/quizzes/<id>/report
#    ภาพรวม, รายบุคคล (ครั้งที่ดีที่สุด), รายข้อ (ผู้ตอบ + รายละเอียดคำตอบ + เฉลย),
#    ครั้งที่หมดเวลา, Empty state (ไม่มีผู้ส่ง / ไม่มีคำถาม) และสิทธิ์ Super Admin / Admin
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest
import uuid
from datetime import datetime, timedelta, timezone

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, Permission, UserPermissionOverride, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, ClassroomMember
from app.models.quiz import QuizAttempt
from app.services.quiz.report import summarize, pick_best, question_stats

API = "/api/v1"


def row(user, pct=None, passed=False, graded=True, score=None, secs=None):
    return {"user_id": user, "graded": graded, "percentage": pct, "is_passed": passed,
            "score": score, "duration_seconds": secs}


class TestReportCalculations(unittest.TestCase):
    def test_summarize_empty_returns_none_not_zero(self):
        s = summarize([])
        self.assertEqual((s["submissions"], s["learners"], s["passed"], s["failed"]), (0, 0, 0, 0))
        self.assertIsNone(s["average_percentage"])
        self.assertIsNone(s["average_score"])
        self.assertIsNone(s["average_duration_seconds"])
        self.assertIsNone(s["pass_rate"])

    def test_summarize_counts_and_averages(self):
        s = summarize([
            row("a", 0, False, score=0, secs=60),
            row("a", 100, True, score=2, secs=120),
            row("b", 50, False, score=1, secs=30),
            row("c", graded=False),  # หมดเวลา ไม่มีผลคะแนน
        ])
        self.assertEqual(s["submissions"], 3)
        self.assertEqual(s["expired_attempts"], 1)
        self.assertEqual(s["learners"], 3)
        self.assertEqual((s["passed"], s["failed"]), (1, 2))
        self.assertEqual(s["pass_rate"], 33.3)
        self.assertEqual(s["average_percentage"], 50.0)
        self.assertEqual(s["average_score"], 1.0)
        self.assertEqual(s["average_duration_seconds"], 70)

    def test_summarize_ignores_missing_duration(self):
        s = summarize([row("a", 80, True, secs=None), row("b", 40, False, secs=90)])
        self.assertEqual(s["average_duration_seconds"], 90)

    def test_pick_best_highest_then_latest(self):
        r1, r2, r3 = row("a", 50), row("a", 80), row("a", 80)
        self.assertIs(pick_best([r1, r2, r3]), r3)
        self.assertIs(pick_best([r2, r1]), r2)

    def test_pick_best_skips_ungraded(self):
        self.assertIsNone(pick_best([row("a", graded=False)]))
        self.assertIsNone(pick_best([]))

    def test_question_stats(self):
        st = question_stats(4, [
            {"user_id": "a", "answered": True, "is_correct": True},
            {"user_id": "a", "answered": True, "is_correct": False},
            {"user_id": "b", "answered": True, "is_correct": True},
            {"user_id": "c", "answered": False, "is_correct": False},
        ])
        self.assertEqual(st, {"answered": 3, "respondents": 2, "correct": 2, "incorrect": 1,
                              "unanswered": 1, "accuracy": 50.0})

    def test_question_stats_without_submissions(self):
        st = question_stats(0, [])
        self.assertEqual((st["answered"], st["correct"], st["incorrect"], st["unanswered"]), (0, 0, 0, 0))
        self.assertIsNone(st["accuracy"])


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-quiz-results-report-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestQuizResultsApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.c = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@qr.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.owner = user("owner", "instructor")
        cls.superadmin = user("super", "super_admin")
        cls.admin = user("admin", "admin")
        cls.admin_noperm = user("admin2", "admin")
        cls.ann, cls.ben, cls.cat = user("ann", "student"), user("ben", "student"), user("cat", "student")
        db.session.flush()
        perm = Permission.query.filter_by(permission_name="quizzes.view").first()
        db.session.add(UserPermissionOverride(user_id=cls.admin_noperm.user_id, permission_id=perm.permission_id, granted=False))
        course = Classroom(instructor_id=cls.owner.user_id, title="คอร์สผลสอบ", status="active")
        db.session.add(course)
        db.session.flush()
        for s in (cls.ann, cls.ben, cls.cat):
            db.session.add(ClassroomMember(classroom_id=course.classroom_id, user_id=s.user_id, status="enrolled"))
        db.session.commit()
        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        cls.h = {k: tok(getattr(cls, k)) for k in ("owner", "superadmin", "admin", "admin_noperm", "ann", "ben", "cat")}
        cls.cid = str(course.classroom_id)

        def new_quiz(title):
            return cls.c.post(f"{API}/quizzes", headers=cls.h["owner"], json={
                "title": title, "course_id": cls.cid, "passing_score": 50}).get_json()["quiz"]["quiz_id"]

        cls.qid = new_quiz("ผลสอบหลัก")
        cls.empty_qid = new_quiz("ยังไม่มีคำถาม")
        cls.nosub_qid = new_quiz("ยังไม่มีผู้ส่ง")
        cls.mc = cls.c.post(f"{API}/quizzes/{cls.qid}/questions", headers=cls.h["owner"], json={
            "question_text": "เลือกถูก", "question_type": "multiple_choice",
            "options": [{"option_text": "ถูก", "is_correct": True}, {"option_text": "ผิด", "is_correct": False}]}).get_json()["question"]
        cls.sa = cls.c.post(f"{API}/quizzes/{cls.qid}/questions", headers=cls.h["owner"], json={
            "question_text": "1+1", "question_type": "short_answer", "options": ["2"]}).get_json()["question"]
        cls.c.post(f"{API}/quizzes/{cls.nosub_qid}/questions", headers=cls.h["owner"], json={
            "question_text": "ข้อเดียว", "question_type": "short_answer", "options": ["x"]})
        right = [o for o in cls.mc["options"] if o["is_correct"]][0]["option_id"]
        wrong = [o for o in cls.mc["options"] if not o["is_correct"]][0]["option_id"]

        def take(who, opt, text):
            h = cls.h[who]
            att = cls.c.post(f"{API}/quizzes/{cls.qid}/attempts", headers=h).get_json()["attempt"]
            answers = [{"question_id": cls.mc["question_id"], "option_id": opt}]
            if text is not None:
                answers.append({"question_id": cls.sa["question_id"], "text_answer": text})
            res = cls.c.post(f"{API}/quizzes/{cls.qid}/submit", headers=h, json={"attempt_id": att["attempt_id"], "answers": answers})
            assert res.status_code in (200, 201), res.get_json()

        take("ann", wrong, "3")   # ann ครั้งที่ 1: 0%
        take("ann", right, "2")   # ann ครั้งที่ 2: 100%
        take("ben", wrong, None)  # ben: 0% ไม่ได้ตอบข้อ 1+1
        # cat: เริ่มแล้วหมดเวลา ไม่มีผลคะแนน
        now = datetime.now(timezone.utc)
        db.session.add(QuizAttempt(quiz_id=uuid.UUID(cls.qid), user_id=cls.cat.user_id, status="expired",
                                   started_at=now - timedelta(minutes=30), submitted_at=now))
        db.session.commit()
        cls.report = cls.c.get(f"{API}/quizzes/{cls.qid}/report", headers=cls.h["superadmin"]).get_json()

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    # ---------- สิทธิ์ ----------
    def test_permissions(self):
        url = f"{API}/quizzes/{self.qid}/report"
        self.assertEqual(self.c.get(url, headers=self.h["superadmin"]).status_code, 200)
        self.assertEqual(self.c.get(url, headers=self.h["admin"]).status_code, 200)
        self.assertEqual(self.c.get(url, headers=self.h["owner"]).status_code, 200)
        self.assertEqual(self.c.get(url, headers=self.h["admin_noperm"]).status_code, 403)
        self.assertEqual(self.c.get(url, headers=self.h["ann"]).status_code, 403)
        self.assertEqual(self.c.get(url).status_code, 401)

    # ---------- ภาพรวม ----------
    def test_summary_from_real_submissions(self):
        s = self.report["summary"]
        self.assertEqual(s["submissions"], 3)          # ครั้งที่หมดเวลาไม่นับเป็นการส่ง
        self.assertEqual(s["expired_attempts"], 1)
        self.assertEqual(s["learners"], 3)             # ann, ben, cat
        self.assertEqual((s["passed"], s["failed"]), (1, 2))
        self.assertEqual(s["average_percentage"], 33.3)  # (0 + 100 + 0) / 3
        self.assertEqual(s["average_score"], 0.67)       # (0 + 2 + 0) / 3
        self.assertIsNotNone(s["average_duration_seconds"])
        self.assertEqual(s["passing_score"], 50.0)
        self.assertEqual(s["total_points"], 2.0)

    def test_list_stats_match_report(self):
        quizzes = self.c.get(f"{API}/quizzes", headers=self.h["owner"]).get_json()["quizzes"]
        st = [q for q in quizzes if q["quiz_id"] == self.qid][0]["stats"]
        self.assertEqual({k: st[k] for k in ("submissions", "learners", "passed", "failed")}, {"submissions": 3, "learners": 3, "passed": 1, "failed": 2})

    # ---------- รายบุคคล ----------
    def test_learner_best_attempt(self):
        ann = [l for l in self.report["learners"] if l["name"] == "ann"][0]
        self.assertEqual(ann["email"], "ann@qr.test")
        self.assertEqual(ann["attempts_count"], 2)
        self.assertEqual((ann["best_attempt_no"], ann["best_score"], ann["best_total_score"], ann["best_percentage"]), (2, 2.0, 2.0, 100.0))
        self.assertTrue(ann["is_passed"])
        self.assertEqual([a["attempt_no"] for a in ann["attempts"]], [1, 2])
        self.assertEqual([a["correct_count"] for a in ann["attempts"]], [0, 2])

    def test_expired_only_learner_has_no_score(self):
        cat = [l for l in self.report["learners"] if l["name"] == "cat"][0]
        self.assertFalse(cat["is_passed"])
        self.assertIsNone(cat["best_percentage"])
        self.assertIsNone(cat["best_score"])
        self.assertEqual(cat["graded_count"], 0)
        att = cat["attempts"][0]
        self.assertFalse(att["graded"])
        self.assertIsNone(att["percentage"])
        self.assertIsNone(att["duration_seconds"])

    def test_admin_can_open_attempt_detail(self):
        ann = [l for l in self.report["learners"] if l["name"] == "ann"][0]
        att = ann["attempts"][0]["attempt_id"]
        res = self.c.get(f"{API}/quizzes/{self.qid}/attempts/{att}/review", headers=self.h["superadmin"])
        self.assertEqual(res.status_code, 200, res.get_json())
        body = res.get_json()
        self.assertEqual(len(body["reviews"]), 2)
        self.assertEqual(body["reviews"][0]["correct_answer"], "ถูก")

    # ---------- รายข้อ ----------
    def test_question_stats_and_responses(self):
        mc = [q for q in self.report["questions"] if q["question_type"] == "multiple_choice"][0]
        self.assertEqual((mc["answered"], mc["respondents"], mc["correct"], mc["incorrect"], mc["unanswered"]), (3, 2, 1, 2, 0))
        self.assertEqual(mc["accuracy"], 33.3)
        self.assertEqual(mc["correct_answer"], "ถูก")
        self.assertEqual(sorted(r["answer"] for r in mc["responses"]), ["ถูก", "ผิด", "ผิด"])
        sa = [q for q in self.report["questions"] if q["question_type"] == "short_answer"][0]
        self.assertEqual((sa["answered"], sa["correct"], sa["incorrect"], sa["unanswered"]), (2, 1, 1, 1))
        self.assertEqual(sa["accuracy"], 33.3)
        self.assertEqual(sa["correct_answer"], ["2"])

    # ---------- Empty state ----------
    def test_quiz_without_questions(self):
        r = self.c.get(f"{API}/quizzes/{self.empty_qid}/report", headers=self.h["admin"]).get_json()
        self.assertEqual(r["quiz"]["questions_count"], 0)
        self.assertEqual(r["questions"], [])
        self.assertIsNone(r["summary"]["total_points"])

    def test_quiz_without_submissions(self):
        r = self.c.get(f"{API}/quizzes/{self.nosub_qid}/report", headers=self.h["admin"]).get_json()
        s = r["summary"]
        self.assertEqual((s["submissions"], s["learners"], s["passed"], s["failed"]), (0, 0, 0, 0))
        for k in ("average_percentage", "average_score", "average_duration_seconds", "pass_rate"):
            self.assertIsNone(s[k], k)
        self.assertEqual(r["learners"], [])
        q = r["questions"][0]
        self.assertIsNone(q["accuracy"])
        self.assertEqual(q["responses"], [])


if __name__ == "__main__":
    unittest.main()
