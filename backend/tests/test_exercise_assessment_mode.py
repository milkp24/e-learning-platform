"""
Regression: โหมด Assessment ของแบบฝึกหัดเชิงโต้ตอบ (Interactive Exercise)

- ค่าเริ่มต้นเป็น assessment, ตั้ง practice ได้, ค่าอื่นถูกปฏิเสธ
- โหมด assessment: ผู้เรียนไม่ได้รับเฉลย คำใบ้ คำอธิบาย และเรียก API ตรวจคำตอบก่อนส่งไม่ได้ (403)
- ส่งคำตอบ: ตอบถูก / ตอบผิด / ส่งคำตอบว่าง / ข้อมูลคำตอบผิดรูปแบบ / ส่งซ้ำ / ทำหลายครั้ง
  ตรวจคะแนน สถานะผ่าน คำตอบที่บันทึกในประวัติ เฉลย+คำอธิบายหลังส่ง XP (ได้ครั้งเดียว) และสิทธิ์การทำ
ใช้ SQLite in-memory: รันได้โดยไม่ต้องมี Postgres (pytest --noconftest)
"""
import json
import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.role import Role
from app.models.classroom import Classroom, ClassroomMember, Lesson
from app.models.exercise import Exercise, ExerciseAttempt
from app.models.gamification import Level, UserXP, UserLevel


class Cfg:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-assessment-mode-secret-key-0123456789"


ACTIVITIES = [
    {"id": "fc-1", "type": "fill_code", "title": "GPIO", "code_template": "GPIO.setup(17, ____)",
     "correct_answer": "GPIO.OUT", "score": 40, "hint": "ขาส่งไฟออก", "explanation": "ส่งไฟออกต้องใช้ OUT"},
    {"id": "dc-1", "type": "debug_code", "title": "Bug", "initial_code": "print(1",
     "correct_code": "print(1)", "score": 20, "hint": "นับวงเล็บ", "explanation": "ขาดวงเล็บปิด"},
    {"id": "mt-1", "type": "matching", "title": "Match", "score": 20, "explanation": "อุปกรณ์รับ/ส่งค่า",
     "pairs": [{"left": "Sensor", "right": "วัดค่า"}, {"left": "Actuator", "right": "สั่งงาน"}]},
    {"id": "or-1", "type": "ordering", "title": "Order", "score": 20, "explanation": "ลำดับการทำงาน",
     "items": ["อ่านค่า", "ประมวลผล", "สั่งงาน"]},
]

ALL_RIGHT = {
    "fc-1": "GPIO.OUT",
    "dc-1": "print(1)",
    "mt-1": {"Sensor": "วัดค่า", "Actuator": "สั่งงาน"},
    "or-1": ["อ่านค่า", "ประมวลผล", "สั่งงาน"],
}
ALL_WRONG = {
    "fc-1": "GPIO.IN",
    "dc-1": "print(2)",
    "mt-1": {"Sensor": "สั่งงาน", "Actuator": "วัดค่า"},
    "or-1": ["สั่งงาน", "อ่านค่า", "ประมวลผล"],
}
SECRETS = ["GPIO.OUT", "print(1)", "ส่งไฟออกต้องใช้ OUT", "ขาดวงเล็บปิด", "ขาส่งไฟออก", "นับวงเล็บ", "pairs", "validation_rule"]
XP = 50


class TestExerciseAssessmentMode(unittest.TestCase):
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

        cls.inst = user("inst_am@example.com", "instructor")
        cls.std = user("std_am@example.com", "student")
        db.session.commit()
        room = Classroom(instructor_id=cls.inst.user_id, title="IoT", status="active")
        db.session.add(room)
        db.session.flush()
        cls.lesson = Lesson(classroom_id=room.classroom_id, title="GPIO", sequence_no=1, status="active")
        db.session.add(cls.lesson)
        db.session.flush()
        db.session.add(ClassroomMember(classroom_id=room.classroom_id, user_id=cls.std.user_id, status="enrolled"))
        db.session.commit()

        h = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}", "Content-Type": "application/json"}
        cls.h_inst, cls.h_std = h(cls.inst), h(cls.std)

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    # ---------------- helpers ----------------
    def create(self, **extra):
        body = {"lesson_id": str(self.lesson.lesson_id), "title": "LED", "total_score": 100, "xp_reward": XP,
                "status": "published", "activities_data": ACTIVITIES}
        body.update(extra)
        res = self.c.post("/api/v1/exercises", headers=self.h_inst, data=json.dumps(body))
        self.assertEqual(res.status_code, 201, res.get_json())
        return res.get_json()["exercise"]

    def start(self, ex_id, expect=201):
        res = self.c.post(f"/api/v1/exercises/{ex_id}/start", headers=self.h_std)
        self.assertEqual(res.status_code, expect, res.get_json())
        body = res.get_json()
        return body.get("attempt", body)

    def submit(self, ex_id, answers, attempt_id=None, raw=None):
        payload = raw if raw is not None else {"answers": answers, "checklists": []}
        if attempt_id:
            payload["attempt_id"] = attempt_id
        return self.c.post(f"/api/v1/exercises/{ex_id}/submit", headers=self.h_std, data=json.dumps(payload))

    def check(self, ex_id, answer="GPIO.OUT"):
        return self.c.post(f"/api/v1/exercises/{ex_id}/activities/fc-1/check", headers=self.h_std,
                           data=json.dumps({"answer": answer}))

    def xp_rows(self, ex_id):
        import uuid
        return UserXP.query.filter_by(user_id=self.std.user_id, source_type="exercise",
                                      source_id=uuid.UUID(ex_id)).all()

    def attempts(self, ex_id):
        res = self.c.get(f"/api/v1/exercises/{ex_id}/attempts", headers=self.h_std)
        self.assertEqual(res.status_code, 200, res.get_json())
        return res.get_json()["attempts"]

    # ---------------- mode setting ----------------
    def test_01_default_mode_is_assessment_and_validation(self):
        ex = self.create()
        self.assertEqual(ex["mode"], "assessment")
        bad = self.c.post("/api/v1/exercises", headers=self.h_inst, data=json.dumps({
            "lesson_id": str(self.lesson.lesson_id), "title": "x", "mode": "exam", "activities_data": ACTIVITIES}))
        self.assertEqual(bad.status_code, 400)
        upd = self.c.put(f"/api/v1/exercises/{ex['exercise_id']}", headers=self.h_inst, data=json.dumps({"mode": "practice"}))
        self.assertEqual(upd.status_code, 200, upd.get_json())
        self.assertEqual(db.session.get(Exercise, __import__("uuid").UUID(ex["exercise_id"])).mode, "practice")
        upd = self.c.put(f"/api/v1/exercises/{ex['exercise_id']}", headers=self.h_inst, data=json.dumps({"mode": "nope"}))
        self.assertEqual(upd.status_code, 400)

    # ---------------- before submit ----------------
    def test_02_student_view_has_no_solution_hint_or_explanation(self):
        ex = self.create()
        res = self.c.get(f"/api/v1/exercises/{ex['exercise_id']}", headers=self.h_std)
        self.assertEqual(res.status_code, 200)
        raw = json.dumps(res.get_json(), ensure_ascii=False)
        for secret in SECRETS:
            self.assertNotIn(secret, raw, secret)
        self.assertIn('"mode": "assessment"', raw)

    def test_03_check_api_blocked_in_assessment(self):
        ex = self.create()
        self.start(ex["exercise_id"])
        for answer in ("GPIO.OUT", "GPIO.IN"):
            res = self.check(ex["exercise_id"], answer)
            self.assertEqual(res.status_code, 403, res.get_json())
            body = json.dumps(res.get_json(), ensure_ascii=False)
            self.assertNotIn("is_correct", body)
        # ไม่บันทึกคำตอบหรือคะแนนใด ๆ จากการเรียกที่ถูกปฏิเสธ
        att = ExerciseAttempt.query.filter_by(user_id=self.std.user_id, status="in_progress").first()
        self.assertFalse((att.answers_data or {}).get("activities"))
        self.assertFalse(att.score)

    def test_04_practice_mode_keeps_check_and_hint(self):
        ex = self.create(mode="practice")
        view = self.c.get(f"/api/v1/exercises/{ex['exercise_id']}", headers=self.h_std).get_json()
        self.assertIn("ขาส่งไฟออก", json.dumps(view, ensure_ascii=False))  # คำใบ้เห็นได้ในโหมดฝึกหัด
        self.assertNotIn("GPIO.OUT", json.dumps(view, ensure_ascii=False))  # แต่ไม่มีเฉลย
        self.start(ex["exercise_id"])
        res = self.check(ex["exercise_id"], "GPIO.IN")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json(), {"activity_id": "fc-1", "answer": "GPIO.IN", "is_correct": False})

    # ---------------- submit ----------------
    def test_05_submit_all_correct(self):
        ex = self.create()
        ex_id = ex["exercise_id"]
        self.start(ex_id)
        res = self.submit(ex_id, ALL_RIGHT)
        self.assertEqual(res.status_code, 200, res.get_json())
        r = res.get_json()["result"]
        self.assertEqual(r["score"], 100.0)
        self.assertEqual(r["total_score"], 100.0)
        self.assertTrue(r["is_passed"])
        self.assertEqual(r["xp_earned"], XP)
        fb = r["activity_feedback"]
        # เฉลย + คำอธิบายครบทุกประเภทหลังส่ง
        self.assertEqual(fb["fc-1"]["correct_answer"], "GPIO.OUT")
        self.assertEqual(fb["dc-1"]["correct_answer"], "print(1)")
        self.assertEqual(fb["mt-1"]["correct_answer"], ACTIVITIES[2]["pairs"])
        self.assertEqual(fb["or-1"]["correct_answer"], ACTIVITIES[3]["items"])
        for act in ACTIVITIES:
            self.assertEqual(fb[act["id"]]["explanation"], act["explanation"])
            self.assertTrue(fb[act["id"]]["is_correct"])
        # คำตอบจริงบันทึกในประวัติ
        self.assertEqual(r["answers_data"]["activities"], ALL_RIGHT)
        latest = self.c.get(f"/api/v1/exercises/{ex_id}/result", headers=self.h_std).get_json()["result"]
        self.assertEqual(latest["answers_data"]["activities"], ALL_RIGHT)
        self.assertEqual(latest["feedback_data"]["activity_feedback"]["fc-1"]["correct_answer"], "GPIO.OUT")
        self.assertEqual(len(self.xp_rows(ex_id)), 1)

    def test_06_submit_all_wrong(self):
        ex = self.create()
        ex_id = ex["exercise_id"]
        self.start(ex_id)
        r = self.submit(ex_id, ALL_WRONG).get_json()["result"]
        self.assertEqual(r["score"], 0.0)
        self.assertFalse(r["is_passed"])
        self.assertEqual(r["xp_earned"], 0)
        self.assertEqual(r["answers_data"]["activities"], ALL_WRONG)
        fb = r["activity_feedback"]
        for act in ACTIVITIES:
            self.assertFalse(fb[act["id"]]["is_correct"])
            self.assertEqual(fb[act["id"]]["explanation"], act["explanation"])
        self.assertEqual(fb["fc-1"]["correct_answer"], "GPIO.OUT")
        self.assertEqual(self.xp_rows(ex_id), [])

    def test_07_partial_score_and_pass_threshold(self):
        ex = self.create()
        ex_id = ex["exercise_id"]
        self.start(ex_id)
        answers = dict(ALL_WRONG, **{"fc-1": "GPIO.OUT", "mt-1": {"Sensor": "วัดค่า"}})  # 40 + 10 = 50
        r = self.submit(ex_id, answers).get_json()["result"]
        self.assertEqual(r["score"], 50.0)
        self.assertTrue(r["is_passed"])  # เกณฑ์ผ่าน 50%

    def test_08_submit_empty_and_malformed_answers(self):
        ex = self.create()
        ex_id = ex["exercise_id"]
        self.start(ex_id)
        res = self.submit(ex_id, {})
        self.assertEqual(res.status_code, 200, res.get_json())
        r = res.get_json()["result"]
        self.assertEqual(r["score"], 0.0)
        self.assertFalse(r["is_passed"])
        self.assertEqual(r["answers_data"]["activities"], {})

        # คำตอบผิดรูปแบบ (ไม่ใช่ object) และ id กิจกรรมที่ไม่มีจริง: ไม่ล่ม และไม่บันทึกขยะ
        self.start(ex_id)
        res = self.submit(ex_id, None, raw={"answers": ["GPIO.OUT"], "checklists": "x"})
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertEqual(res.get_json()["result"]["score"], 0.0)
        self.start(ex_id)
        res = self.submit(ex_id, {"fc-1": "GPIO.OUT", "evil": "x" * 10})
        self.assertEqual(res.get_json()["result"]["answers_data"]["activities"], {"fc-1": "GPIO.OUT"})

    def test_09_duplicate_submit_rejected_no_double_score_or_xp(self):
        ex = self.create()
        ex_id = ex["exercise_id"]
        att = self.start(ex_id)
        first = self.submit(ex_id, ALL_RIGHT, attempt_id=att["attempt_id"])
        self.assertEqual(first.status_code, 200)
        before_level = UserLevel.query.filter_by(user_id=self.std.user_id).first()
        xp_before = before_level.current_xp if before_level else 0
        # ส่งซ้ำ (ทั้งแบบมี attempt_id และไม่มี) ถูกปฏิเสธ
        for kwargs in ({"attempt_id": att["attempt_id"]}, {}):
            again = self.submit(ex_id, ALL_WRONG, **kwargs)
            self.assertEqual(again.status_code, 400, again.get_json())
        hist = self.attempts(ex_id)
        self.assertEqual(len(hist), 1)
        self.assertEqual(hist[0]["score"], 100.0)
        self.assertEqual(hist[0]["answers_data"]["activities"], ALL_RIGHT)  # ไม่ถูกเขียนทับด้วยคำตอบใหม่
        self.assertEqual(len(self.xp_rows(ex_id)), 1)
        after_level = UserLevel.query.filter_by(user_id=self.std.user_id).first()
        self.assertEqual(after_level.current_xp if after_level else 0, xp_before)

    def test_10_attempt_of_other_exercise_rejected(self):
        ex_a, ex_b = self.create(), self.create()
        att_a = self.start(ex_a["exercise_id"])
        res = self.submit(ex_b["exercise_id"], ALL_RIGHT, attempt_id=att_a["attempt_id"])
        self.assertEqual(res.status_code, 400, res.get_json())
        self.assertEqual(self.xp_rows(ex_b["exercise_id"]), [])
        # attempt ของ A ยังส่งได้ตามปกติ
        self.assertEqual(self.submit(ex_a["exercise_id"], ALL_RIGHT).status_code, 200)

    def test_11_multiple_attempts_history_xp_once_and_limit(self):
        ex = self.create(max_attempts=3)
        ex_id = ex["exercise_id"]
        scores = []
        for answers in (ALL_WRONG, ALL_RIGHT, ALL_RIGHT):
            self.start(ex_id)
            r = self.submit(ex_id, answers).get_json()["result"]
            scores.append((r["score"], r["is_passed"], r["xp_earned"]))
        self.assertEqual(scores, [(0.0, False, 0), (100.0, True, XP), (100.0, True, 0)])  # XP ครั้งแรกที่ผ่านเท่านั้น
        self.assertEqual(len(self.xp_rows(ex_id)), 1)
        # ใช้สิทธิ์ครบแล้ว เริ่มใหม่ไม่ได้
        self.start(ex_id, expect=403)
        hist = self.attempts(ex_id)
        self.assertEqual(len(hist), 3)
        self.assertTrue(all(h["status"] == "completed" for h in hist))
        self.assertEqual(sorted(h["answers_data"]["activities"]["fc-1"] for h in hist),
                         sorted(["GPIO.IN", "GPIO.OUT", "GPIO.OUT"]))


if __name__ == "__main__":
    unittest.main()
