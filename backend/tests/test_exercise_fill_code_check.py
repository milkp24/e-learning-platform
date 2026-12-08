# =====================================================================
# test_exercise_fill_code_check.py — ตรวจคำตอบกิจกรรม Fill Code ทีละข้อ
# POST /api/v1/exercises/<id>/activities/<activity_id>/check
# - ตรวจกับเฉลยจริง (รองรับหลายคำตอบ, ตัดช่องว่าง, ' = ")
# - ไม่ส่งเฉลยกลับ, ต้องมีเซสชันที่กำลังทำ, บันทึกคำตอบลงเซสชัน
# - คำตอบที่ส่งจริงแสดงในผลหลังส่ง (answers_data)
# ใช้ SQLite in-memory
# =====================================================================
import json
import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.role import Role
from app.models.classroom import Classroom, ClassroomMember, Lesson
from app.models.exercise import ExerciseAttempt
from app.models.gamification import Level, UserXP
from app.services.exercise_service import fill_code_is_correct


class TestFillCodeMatcher(unittest.TestCase):
    def test_exact_and_whitespace(self):
        self.assertTrue(fill_code_is_correct("GPIO.OUT", "GPIO.OUT"))
        self.assertTrue(fill_code_is_correct("  GPIO.OUT  ", "GPIO.OUT"))

    def test_quotes_equivalent(self):
        self.assertTrue(fill_code_is_correct("'Milk'", '"Milk"'))

    def test_multiple_accepted_answers(self):
        self.assertTrue(fill_code_is_correct("GPIO.OUT", ["GPIO.IN", "GPIO.OUT"]))
        self.assertFalse(fill_code_is_correct("GPIO.HIGH", ["GPIO.IN", "GPIO.OUT"]))

    def test_wrong_empty_and_missing(self):
        self.assertFalse(fill_code_is_correct("GPIO.IN", "GPIO.OUT"))
        self.assertFalse(fill_code_is_correct("", "GPIO.OUT"))
        self.assertFalse(fill_code_is_correct(None, "GPIO.OUT"))
        self.assertFalse(fill_code_is_correct("GPIO.OUT", None))


class Cfg:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-fill-code-check-secret-key-0123456789"


class TestFillCodeCheckApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(Cfg)
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        cls.c = cls.app.test_client()
        db.create_all()
        for name in ("super_admin", "admin", "instructor", "student"):
            if not Role.query.filter_by(role_name=name).first():
                db.session.add(Role(role_name=name))
        if not Level.query.filter_by(level_number=1).first():
            db.session.add(Level(level_number=1, title="Beginner", min_xp=0))
        db.session.commit()

        def user(email, role):
            u = User(email=email, status="active")
            u.set_password("SecurePass123!")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            return u

        cls.inst = user("inst_fc@example.com", "instructor")
        cls.std = user("std_fc@example.com", "student")
        cls.other = user("other_fc@example.com", "student")
        db.session.commit()
        room = Classroom(instructor_id=cls.inst.user_id, title="IoT", status="active")
        db.session.add(room)
        db.session.flush()
        lesson = Lesson(classroom_id=room.classroom_id, title="GPIO", sequence_no=1, status="active")
        db.session.add(lesson)
        db.session.flush()
        for u in (cls.std, cls.other):
            db.session.add(ClassroomMember(classroom_id=room.classroom_id, user_id=u.user_id, status="enrolled"))
        db.session.commit()

        h = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}", "Content-Type": "application/json"}
        cls.h_inst, cls.h_std, cls.h_other = h(cls.inst), h(cls.std), h(cls.other)
        res = cls.c.post("/api/v1/exercises", headers=cls.h_inst, data=json.dumps({
            "lesson_id": str(lesson.lesson_id), "title": "LED", "total_score": 100, "xp_reward": 50, "status": "published", "mode": "practice",
            "activities_data": [
                {"id": "fc-1", "type": "fill_code", "title": "GPIO", "code_template": "GPIO.setup(17, ____)",
                 "correct_answer": "GPIO.OUT", "score": 100, "explanation": "ขาที่ส่งไฟออกต้องตั้งเป็น OUT"},
                {"id": "ms-1", "type": "mission", "title": "Mission", "score": 0},
            ],
        }))
        assert res.status_code == 201, res.get_json()
        cls.ex_id = res.get_json()["exercise"]["exercise_id"]

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    def url(self, act="fc-1"):
        return f"/api/v1/exercises/{self.ex_id}/activities/{act}/check"

    def check(self, answer, headers=None, act="fc-1"):
        return self.c.post(self.url(act), headers=headers or self.h_std, data=json.dumps({"answer": answer}))

    def test_1_requires_active_attempt(self):
        res = self.check("GPIO.OUT", headers=self.h_other)
        self.assertEqual(res.status_code, 400)
        self.assertIn("เริ่มทำ", res.get_json()["message"])

    def test_2_check_wrong_then_right_and_saved(self):
        self.assertEqual(self.c.post(f"/api/v1/exercises/{self.ex_id}/start", headers=self.h_std).status_code, 201)

        wrong = self.check("GPIO.IN")
        self.assertEqual(wrong.status_code, 200)
        body = wrong.get_json()
        self.assertEqual(body, {"activity_id": "fc-1", "answer": "GPIO.IN", "is_correct": False})
        self.assertNotIn("correct_answer", json.dumps(body))

        right = self.check("GPIO.OUT").get_json()
        self.assertTrue(right["is_correct"])

        att = ExerciseAttempt.query.filter_by(user_id=self.std.user_id, status="in_progress").first()
        db.session.refresh(att)
        self.assertEqual(att.answers_data["activities"]["fc-1"], "GPIO.OUT")

        # ตรวจหลายครั้งไม่บันทึกคะแนนและไม่ได้ XP
        for _ in range(3):
            self.check("GPIO.OUT")
        db.session.refresh(att)
        self.assertEqual(att.status, "in_progress")
        self.assertFalse(att.score)
        self.assertFalse(att.xp_earned)
        self.assertEqual(UserXP.query.filter_by(user_id=self.std.user_id).count(), 0)

        # ส่งจริงแล้วคำตอบอยู่ในผล และหน้า /result
        sub = self.c.post(f"/api/v1/exercises/{self.ex_id}/submit", headers=self.h_std,
                          data=json.dumps({"answers": {"fc-1": "GPIO.OUT"}})).get_json()["result"]
        self.assertEqual(sub["score"], 100.0)
        self.assertEqual(sub["answers_data"]["activities"]["fc-1"], "GPIO.OUT")
        # หลังส่งจึงเห็นเฉลย และได้ XP ครั้งเดียว
        self.assertEqual(sub["activity_feedback"]["fc-1"]["correct_answer"], "GPIO.OUT")
        self.assertEqual(sub["activity_feedback"]["fc-1"]["explanation"], "ขาที่ส่งไฟออกต้องตั้งเป็น OUT")
        self.assertEqual(UserXP.query.filter_by(user_id=self.std.user_id).count(), 1)
        latest = self.c.get(f"/api/v1/exercises/{self.ex_id}/result", headers=self.h_std).get_json()["result"]
        self.assertEqual(latest["answers_data"]["activities"]["fc-1"], "GPIO.OUT")

        # ส่งแล้วตรวจต่อไม่ได้
        self.assertEqual(self.check("GPIO.OUT").status_code, 400)

    def test_3_validation(self):
        self.c.post(f"/api/v1/exercises/{self.ex_id}/start", headers=self.h_other)
        self.assertEqual(self.check("   ", headers=self.h_other).status_code, 400)
        self.assertEqual(self.check("x", headers=self.h_other, act="ms-1").status_code, 400)
        self.assertEqual(self.check("x", headers=self.h_other, act="nope").status_code, 404)
        self.assertEqual(self.c.post(self.url(), data=json.dumps({"answer": "x"}), headers={"Content-Type": "application/json"}).status_code, 401)

    def test_4_student_view_hides_solution_and_explanation(self):
        # ก่อนส่งประเมินผล ผู้เรียนต้องไม่ได้รับเฉลยหรือคำอธิบายจาก API (ดูผ่าน DevTools ก็ไม่เห็น)
        res = self.c.get(f"/api/v1/exercises/{self.ex_id}", headers=self.h_std)
        self.assertEqual(res.status_code, 200, res.get_json())
        raw = json.dumps(res.get_json(), ensure_ascii=False)
        self.assertNotIn("GPIO.OUT", raw)
        self.assertNotIn("ขาที่ส่งไฟออกต้องตั้งเป็น OUT", raw)


class StripSolutionsTest(unittest.TestCase):
    def test_strips_all_secret_fields(self):
        from app.services.exercise_service import ExerciseService
        data = {"exercise_id": "x", "activities_data": [
            {"id": "d1", "type": "debug_code", "correct_code": "print(1)", "validation_rule": "print\\(1\\)",
             "explanation": "อธิบาย", "expected_output": "1", "hint": "ลองดูวงเล็บ"},
            {"id": "f1", "type": "fill_code", "correct_answer": "A", "explanation": "อธิบาย"},
        ]}
        import copy
        for mode in ("assessment", "practice", None):
            payload = copy.deepcopy(data)
            if mode:
                payload["mode"] = mode
            acts = ExerciseService.strip_solutions(payload)["activities_data"]
            for a in acts:
                for key in ("correct_answer", "correct_code", "validation_rule", "explanation"):
                    self.assertNotIn(key, a)
            # โจทย์ที่ผู้เรียนต้องเห็นยังอยู่ครบ
            self.assertEqual(acts[0]["expected_output"], "1")
            # คำใบ้: เห็นได้เฉพาะโหมดฝึกหัด (ไม่ระบุโหมด = assessment)
            if mode == "practice":
                self.assertEqual(acts[0]["hint"], "ลองดูวงเล็บ")
            else:
                self.assertNotIn("hint", acts[0])
