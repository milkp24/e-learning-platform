# =====================================================================
# test_phase2_quiz_report.py
# Phase 2 (ข้อเสนอ UI 1.1–1.4)
# - วันเปิด/ปิดแบบทดสอบ: ตรวจรูปแบบ ลำดับวัน และบังคับใช้ตอนเริ่มทำ
# - รายการแบบทดสอบ/แบบฝึกหัด มีสรุปผู้ส่ง/ผ่าน/ไม่ผ่าน และชื่อคอร์ส/บท
# - รายงานผลการทดสอบ: ภาพรวม รายบุคคล รายข้อ และสิทธิ์
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest
from datetime import datetime, timedelta, timezone

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson, ClassroomMember

API = "/api/v1"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-phase2-quiz-report-012345"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestQuizReport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.c = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@rp.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.owner, cls.other = user("owner", "instructor"), user("other", "instructor")
        cls.ann, cls.ben = user("ann", "student"), user("ben", "student")
        db.session.flush()
        cls.course = Classroom(instructor_id=cls.owner.user_id, title="คอร์สรายงาน", status="active")
        db.session.add(cls.course)
        db.session.flush()
        cls.lesson = Lesson(classroom_id=cls.course.classroom_id, title="บท 1", sequence_no=1, status="published")
        db.session.add(cls.lesson)
        for s in (cls.ann, cls.ben):
            db.session.add(ClassroomMember(classroom_id=cls.course.classroom_id, user_id=s.user_id, status="enrolled"))
        db.session.commit()
        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        cls.h_owner, cls.h_other, cls.h_ann, cls.h_ben = tok(cls.owner), tok(cls.other), tok(cls.ann), tok(cls.ben)
        cls.cid = str(cls.course.classroom_id)

        quiz = cls.c.post(f"{API}/quizzes", headers=cls.h_owner, json={
            "title": "รายงาน", "course_id": cls.cid, "passing_score": 50}).get_json()["quiz"]
        cls.qid = quiz["quiz_id"]
        cls.mc = cls.c.post(f"{API}/quizzes/{cls.qid}/questions", headers=cls.h_owner, json={
            "question_text": "เลือกถูก", "question_type": "multiple_choice",
            "options": [{"option_text": "ถูก", "is_correct": True}, {"option_text": "ผิด", "is_correct": False}]}).get_json()["question"]
        cls.sa = cls.c.post(f"{API}/quizzes/{cls.qid}/questions", headers=cls.h_owner, json={
            "question_text": "1+1", "question_type": "short_answer", "options": ["2"]}).get_json()["question"]
        right = [o for o in cls.mc["options"] if o["is_correct"]][0]["option_id"]
        wrong = [o for o in cls.mc["options"] if not o["is_correct"]][0]["option_id"]

        def take(h, opt, text):
            att = cls.c.post(f"{API}/quizzes/{cls.qid}/attempts", headers=h).get_json()["attempt"]
            cls.c.post(f"{API}/quizzes/{cls.qid}/submit", headers=h, json={"attempt_id": att["attempt_id"], "answers": [
                {"question_id": cls.mc["question_id"], "option_id": opt},
                {"question_id": cls.sa["question_id"], "text_answer": text}]})
        take(cls.h_ann, wrong, "3")   # ann ครั้งที่ 1: 0%
        take(cls.h_ann, right, "2")   # ann ครั้งที่ 2: 100%
        take(cls.h_ben, wrong, "2")   # ben: 50% (ผ่านพอดี)
        take(cls.h_owner, right, "2")  # ผู้สอนเจ้าของคอร์สลองทำ: ต้องไม่ถูกนับในสถิติ/รายงาน

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    # ---------- วันเปิด/ปิด ----------
    def test_01_open_close_validation(self):
        base = {"title": "ช่วงเวลา", "course_id": self.cid}
        bad = self.c.post(f"{API}/quizzes", headers=self.h_owner, json={**base, "available_from": "ไม่ใช่วันที่"})
        self.assertEqual(bad.status_code, 400)
        bad = self.c.post(f"{API}/quizzes", headers=self.h_owner, json={
            **base, "available_from": "2026-12-10T09:00", "available_until": "2026-12-01T09:00"})
        self.assertEqual(bad.status_code, 400)
        self.assertIn("หลังวันเปิด", bad.get_json()["message"])
        ok = self.c.post(f"{API}/quizzes", headers=self.h_owner, json={
            **base, "available_from": "2026-12-01T09:00", "available_until": "2026-12-10T17:00"})
        self.assertEqual(ok.status_code, 201, ok.get_json())
        cond = ok.get_json()["quiz"]["condition"]
        self.assertTrue(cond["available_from"].startswith("2026-12-01T02:00"))  # 09:00 เวลาไทย = 02:00 UTC

    def test_02_not_yet_open_and_closed(self):
        now = datetime.now(timezone.utc)
        future = self.c.post(f"{API}/quizzes", headers=self.h_owner, json={
            "title": "ยังไม่เปิด", "course_id": self.cid, "available_from": (now + timedelta(days=1)).isoformat()}).get_json()["quiz"]
        res = self.c.post(f"{API}/quizzes/{future['quiz_id']}/attempts", headers=self.h_ann)
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.get_json()["code"], "QUIZ_NOT_OPEN")
        self.assertEqual(future["condition"]["availability"], "not_yet_open")
        # ผู้สอนเจ้าของคอร์สทดลองทำได้
        self.assertIn(self.c.post(f"{API}/quizzes/{future['quiz_id']}/attempts", headers=self.h_owner).status_code, (200, 201))

        past = self.c.post(f"{API}/quizzes", headers=self.h_owner, json={
            "title": "ปิดแล้ว", "course_id": self.cid, "available_until": (now - timedelta(hours=1)).isoformat()}).get_json()["quiz"]
        res = self.c.post(f"{API}/quizzes/{past['quiz_id']}/attempts", headers=self.h_ann)
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.get_json()["code"], "QUIZ_CLOSED")

        # แก้วันปิดให้เป็นอนาคต -> เปิดทำได้ และล้างค่าได้
        upd = self.c.put(f"{API}/quizzes/{past['quiz_id']}", headers=self.h_owner, json={"available_until": None})
        self.assertEqual(upd.status_code, 200)
        self.assertIsNone(upd.get_json()["quiz"]["condition"]["available_until"])
        self.assertIn(self.c.post(f"{API}/quizzes/{past['quiz_id']}/attempts", headers=self.h_ann).status_code, (200, 201))

    # ---------- สรุปในรายการ ----------
    def test_03_list_stats(self):
        quizzes = self.c.get(f"{API}/quizzes", headers=self.h_owner).get_json()["quizzes"]
        st = [q for q in quizzes if q["quiz_id"] == self.qid][0]["stats"]
        self.assertEqual({k: st[k] for k in ("submissions", "learners", "passed", "failed")}, {"submissions": 3, "learners": 2, "passed": 2, "failed": 0})
        mine = self.c.get(f"{API}/quizzes", headers=self.h_ann).get_json()["quizzes"]
        self.assertNotIn("stats", mine[0])
        # รอบที่ผู้สอนลองทำไม่นับ: รายชื่อผู้เรียนมีแค่ ann กับ ben
        self.assertEqual(set(st["learner_ids"]), {str(self.ann.user_id), str(self.ben.user_id)})
        self.assertEqual(set(st["passed_user_ids"]), {str(self.ann.user_id), str(self.ben.user_id)})

    # ---------- รายงาน ----------
    def test_04_report_permissions(self):
        self.assertEqual(self.c.get(f"{API}/quizzes/{self.qid}/report", headers=self.h_owner).status_code, 200)
        self.assertEqual(self.c.get(f"{API}/quizzes/{self.qid}/report", headers=self.h_other).status_code, 403)
        self.assertEqual(self.c.get(f"{API}/quizzes/{self.qid}/report", headers=self.h_ann).status_code, 403)
        self.assertEqual(self.c.get(f"{API}/quizzes/not-a-uuid/report", headers=self.h_owner).status_code, 400)

    def test_05_report_values(self):
        r = self.c.get(f"{API}/quizzes/{self.qid}/report", headers=self.h_owner).get_json()
        s = r["summary"]
        self.assertEqual((s["submissions"], s["learners"], s["passed"], s["failed"]), (3, 2, 2, 0))
        self.assertEqual(s["average_percentage"], 50.0)  # (0 + 100 + 50) / 3
        ann = [l for l in r["learners"] if l["name"] == "ann"][0]
        self.assertEqual(ann["attempts_count"], 2)
        self.assertEqual(ann["best_percentage"], 100.0)
        self.assertEqual([a["percentage"] for a in ann["attempts"]], [0.0, 100.0])
        mc = [q for q in r["questions"] if q["question_type"] == "multiple_choice"][0]
        self.assertEqual((mc["correct"], mc["incorrect"]), (1, 2))
        self.assertEqual(mc["accuracy"], 33.3)
        right = [o for o in mc["options"] if o["is_correct"]][0]
        self.assertEqual(right["responses"], 1)
        sa = [q for q in r["questions"] if q["question_type"] == "short_answer"][0]
        self.assertEqual(sa["correct"], 2)

    def test_06_instructor_can_open_attempt_review(self):
        r = self.c.get(f"{API}/quizzes/{self.qid}/report", headers=self.h_owner).get_json()
        att = r["learners"][0]["attempts"][0]["attempt_id"]
        res = self.c.get(f"{API}/quizzes/{self.qid}/attempts/{att}/review", headers=self.h_owner)
        self.assertEqual(res.status_code, 200, res.get_json())


if __name__ == "__main__":
    unittest.main()
