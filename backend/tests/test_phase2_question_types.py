# =====================================================================
# test_phase2_question_types.py
# Phase 2 ข้อ 4, 8, 10, 11
# - คำถามแบบข้อความ (short_answer): ตรวจคำตอบหลายแบบ ไม่สนตัวพิมพ์/ช่องว่าง ไม่รั่วเฉลย
# - วิดีโอและตัวอย่างโค้ดในคำถาม: บันทึก ตรวจลิงก์ และส่งให้ผู้เรียน
# - แบบฝึกหัดจับคู่/เรียงลำดับ: ตรวจข้อมูล ซ่อนเฉลย และให้คะแนนตามสัดส่วน
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.exercise import Exercise


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-phase2-question-types-0123"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestPhase2QuestionTypes(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.client = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@qtypes.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.owner = user("owner", "instructor")
        cls.student = user("student", "student")
        db.session.flush()
        cls.course = Classroom(instructor_id=cls.owner.user_id, title="คอร์สประเภทคำถาม", status="active")
        db.session.add(cls.course)
        db.session.flush()
        cls.lesson = Lesson(classroom_id=cls.course.classroom_id, title="บทที่ 1", sequence_no=1, status="published")
        db.session.add(cls.lesson)
        db.session.add(ClassroomMember(classroom_id=cls.course.classroom_id, user_id=cls.student.user_id, status="enrolled"))
        db.session.commit()

        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        cls.h_owner, cls.h_student = tok(cls.owner), tok(cls.student)

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    # ---------------- helpers ----------------
    def _quiz(self, title):
        res = self.client.post("/api/v1/quizzes", json={"title": title, "course_id": str(self.course.classroom_id)}, headers=self.h_owner)
        self.assertEqual(res.status_code, 201, res.get_json())
        return res.get_json()["quiz"]["quiz_id"]

    def _add_q(self, quiz_id, body):
        return self.client.post(f"/api/v1/quizzes/{quiz_id}/questions", json=body, headers=self.h_owner)

    # ---------------- short answer + media ----------------
    def test_01_short_answer_requires_accepted_answer(self):
        qid = self._quiz("ไม่มีคำตอบ")
        res = self._add_q(qid, {"question_text": "อุปกรณ์วัดค่าเรียกว่าอะไร", "question_type": "short_answer", "options": []})
        self.assertEqual(res.status_code, 400)
        self.assertIn("คำตอบที่ถูก", res.get_json()["message"])

    def test_02_reject_bad_video_url_and_language(self):
        qid = self._quiz("ลิงก์ผิด")
        res = self._add_q(qid, {"question_text": "ดูวิดีโอ", "question_type": "multiple_choice",
                                "video_url": "javascript:alert(1)", "options": [{"option_text": "ก", "is_correct": True}]})
        self.assertEqual(res.status_code, 400)
        res = self._add_q(qid, {"question_text": "ดูโค้ด", "question_type": "multiple_choice",
                                "code_snippet": "x", "code_language": "cobol", "options": [{"option_text": "ก", "is_correct": True}]})
        self.assertEqual(res.status_code, 400)

    def test_03_short_answer_with_media_end_to_end(self):
        qid = self._quiz("ข้อความและสื่อ")
        res = self._add_q(qid, {
            "question_text": "อุปกรณ์ที่ใช้วัดอุณหภูมิเรียกว่าอะไร",
            "question_type": "short_answer",
            "video_url": "https://www.youtube.com/watch?v=abc123",
            "code_snippet": "temp = sensor.read()",
            "code_language": "python",
            "options": [{"option_text": "Sensor"}, {"option_text": "เซนเซอร์"}],
        })
        self.assertEqual(res.status_code, 201, res.get_json())
        q = res.get_json()["question"]
        self.assertEqual(q["video_url"], "https://www.youtube.com/watch?v=abc123")
        self.assertEqual(q["code_language"], "python")
        self.assertTrue(all(o["is_correct"] for o in q["options"]))

        # ผู้เรียนเห็นสื่อ แต่ไม่เห็นคำตอบที่ถูก
        res = self.client.get(f"/api/v1/quizzes/{qid}", headers=self.h_student)
        self.assertEqual(res.status_code, 200, res.get_json())
        sq = res.get_json()["questions"][0]
        self.assertEqual(sq["options"], [])
        self.assertEqual(sq["code_snippet"], "temp = sensor.read()")
        self.assertNotIn("Sensor", str(res.get_json()))

        att = self.client.post(f"/api/v1/quizzes/{qid}/attempts", headers=self.h_student).get_json()["attempt"]
        res = self.client.post(f"/api/v1/quizzes/{qid}/submit", headers=self.h_student, json={
            "attempt_id": att["attempt_id"],
            "answers": [{"question_id": q["question_id"], "text_answer": "  sensor  "}],
        })
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertTrue(res.get_json()["is_passed"])

        review = self.client.get(f"/api/v1/quizzes/{qid}/answer-review", headers=self.h_student).get_json()
        item = review["reviews"][0]
        self.assertEqual(item["user_answer"], "sensor")
        self.assertIn("เซนเซอร์", item["correct_answer"])

    def test_04_short_answer_wrong_text_scores_zero(self):
        qid = self._quiz("ตอบผิด")
        q = self._add_q(qid, {"question_text": "2+2", "question_type": "short_answer", "options": ["4", "สี่"]}).get_json()["question"]
        att = self.client.post(f"/api/v1/quizzes/{qid}/attempts", headers=self.h_student).get_json()["attempt"]
        res = self.client.post(f"/api/v1/quizzes/{qid}/submit", headers=self.h_student, json={
            "attempt_id": att["attempt_id"], "answers": [{"question_id": q["question_id"], "text_answer": "5"}]})
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.get_json()["is_passed"])

    # ---------------- exercise matching / ordering ----------------
    def _exercise(self):
        ex = Exercise(lesson_id=self.lesson.lesson_id, title="แบบฝึกหัดจับคู่และเรียงลำดับ", status="published", total_score=100)
        db.session.add(ex)
        db.session.commit()
        return str(ex.exercise_id)

    def _add_act(self, ex_id, body):
        return self.client.post(f"/api/v1/exercises/{ex_id}/activities", json=body, headers=self.h_owner)

    def test_05_activity_validation(self):
        ex_id = self._exercise()
        res = self._add_act(ex_id, {"type": "matching", "title": "จับคู่", "pairs": [{"left": "A", "right": "1"}]})
        self.assertEqual(res.status_code, 400)
        res = self._add_act(ex_id, {"type": "ordering", "title": "เรียง", "items": ["ก", "ก"]})
        self.assertEqual(res.status_code, 400)

    def test_06_matching_and_ordering_end_to_end(self):
        ex_id = self._exercise()
        m = self._add_act(ex_id, {"type": "matching", "title": "จับคู่อุปกรณ์", "score": 50, "pairs": [
            {"left": "DHT22", "right": "วัดอุณหภูมิ"}, {"left": "Relay", "right": "เปิดปิดไฟ"}, {"left": "LDR", "right": "วัดแสง"}]})
        self.assertEqual(m.status_code, 201, m.get_json())
        o = self._add_act(ex_id, {"type": "ordering", "title": "ลำดับการส่งข้อมูล", "score": 50,
                                  "items": ["Sensor", "ESP32", "MQTT", "Dashboard"]})
        self.assertEqual(o.status_code, 201, o.get_json())
        m_id = m.get_json()["activity"]["id"]
        o_id = o.get_json()["activity"]["id"]

        # ผู้เรียนไม่เห็นคู่ที่ถูกหรือลำดับที่ถูก
        data = self.client.get(f"/api/v1/exercises/{ex_id}", headers=self.h_student).get_json()
        acts = {a["id"]: a for a in data["exercise"]["activities_data"]}
        self.assertNotIn("pairs", acts[m_id])
        self.assertEqual(acts[m_id]["left_items"], ["DHT22", "Relay", "LDR"])
        self.assertNotIn("items", acts[o_id])
        self.assertEqual(sorted(acts[o_id]["shuffled_items"]), sorted(["Sensor", "ESP32", "MQTT", "Dashboard"]))

        start = self.client.post(f"/api/v1/exercises/{ex_id}/start", headers=self.h_student)
        self.assertIn(start.status_code, (200, 201), start.get_json())
        res = self.client.post(f"/api/v1/exercises/{ex_id}/submit", headers=self.h_student, json={"answers": {
            m_id: {"DHT22": "วัดอุณหภูมิ", "Relay": "วัดแสง", "LDR": "เปิดปิดไฟ"},  # ถูก 1 ใน 3
            o_id: ["Sensor", "ESP32", "MQTT", "Dashboard"],  # ถูกทั้งหมด
        }})
        self.assertEqual(res.status_code, 200, res.get_json())
        body = res.get_json()
        result = body["result"]
        feedback = result["activity_feedback"]
        self.assertFalse(feedback[m_id]["is_correct"])
        self.assertAlmostEqual(feedback[m_id]["score"], 16.67, places=2)
        self.assertTrue(feedback[o_id]["is_correct"])
        self.assertAlmostEqual(float(result["score"]), 66.67, places=2)

    # ---------------- B-19: ข้อเลือกรูปไม่เฉลยผ่านข้อความ / ไม่ส่ง order_no ----------------
    def test_99_image_choice_hides_caption_and_order_during_exam(self):
        qid = self._quiz("เลือกรูป")
        res = self._add_q(qid, {
            "question_text": "ภาพใดคือ Ultrasonic Sensor",
            "question_type": "image_choice",
            "options": [
                {"option_text": "Ultrasonic Sensor (HC-SR04)", "image_url": "/api/v1/media/uploads/ultrasonic_sensor.png", "is_correct": True},
                {"option_text": "PIR Motion Sensor", "image_url": "/api/v1/media/uploads/pir_sensor.png", "is_correct": False},
            ],
        })
        self.assertEqual(res.status_code, 201, res.get_json())
        res = self._add_q(qid, {
            "question_text": "ข้อใดคือเซนเซอร์",
            "question_type": "multiple_choice",
            "options": [{"option_text": "DHT22", "is_correct": True}, {"option_text": "Relay", "is_correct": False}],
        })
        self.assertEqual(res.status_code, 201, res.get_json())

        res = self.client.get(f"/api/v1/quizzes/{qid}", headers=self.h_student)
        self.assertEqual(res.status_code, 200, res.get_json())
        qs = {q["question_type"]: q for q in res.get_json()["questions"]}
        img_opts = qs["image_choice"]["options"]
        self.assertEqual(len(img_opts), 2)
        self.assertTrue(all(o["option_text"] is None and o["image_url"] for o in img_opts))
        self.assertNotIn("HC-SR04", str(res.get_json()))
        # ข้อความธรรมดายังแสดงตามปกติ
        self.assertEqual(sorted(o["option_text"] for o in qs["multiple_choice"]["options"]), ["DHT22", "Relay"])
        for q in qs.values():
            for o in q["options"]:
                self.assertNotIn("order_no", o)
                self.assertNotIn("is_correct", o)


if __name__ == "__main__":
    unittest.main()
