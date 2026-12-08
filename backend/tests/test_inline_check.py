"""
test_inline_check.py
คำถามแทรกในบทเรียน (Content ชนิด "check"):
- ตรวจรูปแบบคำถามก่อนบันทึก (ปรนัย / ถูก-ผิด / เติมคำ)
- ผู้เรียนไม่ได้รับเฉลยใน API ส่วนผู้สอนเจ้าของคอร์สได้รับครบไว้แก้ไข
- ตอบแล้วได้ผลทันทีพร้อมเฉลย คำอธิบาย และคำอธิบายรายตัวเลือก ตอบซ้ำได้
- ปุ่ม "เรียนจบแล้ว" กดได้เมื่อตอบครบทุกข้อ (ตอบผิดก็นับ)
- ผู้สอนลองตอบได้แต่ไม่บันทึก, บทที่ยังล็อกตอบไม่ได้
"""
import json
import uuid
import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.role import Role
from app.models.classroom import Classroom, Lesson, Content, ClassroomMember
from app.models.progress import LessonProgress, ContentCheckAnswer, LearningActivity
from app.services.lesson_service import LessonService, LessonServiceError
from app.utils.inline_check import normalize_check_content

MCQ = {
    "question_type": "multiple_choice",
    "question_text": "อุปกรณ์ใดทำหน้าที่วัดค่าความชื้นในดิน",
    "options": [
        {"id": "a", "text": "Sensor", "is_correct": True},
        {"id": "b", "text": "Actuator", "is_correct": False, "feedback": "Actuator สั่งงาน ไม่ได้วัดค่า"},
    ],
    "explanation": "Sensor ใช้อ่านค่าจากสภาพแวดล้อม",
}
SHORT = {
    "question_type": "short_answer",
    "question_text": "โปรโตคอลส่งข้อความแบบ publish/subscribe ที่นิยมใน IoT คืออะไร",
    "accepted_answers": ["MQTT"],
    "explanation": "MQTT เบาและเหมาะกับอุปกรณ์ขนาดเล็ก",
}


class TestNormalizeCheckContent(unittest.TestCase):
    def test_mcq_valid(self):
        ok, saved, err = normalize_check_content(json.dumps(MCQ))
        self.assertTrue(ok, err)
        data = json.loads(saved)
        self.assertEqual(len(data["options"]), 2)
        self.assertEqual(data["options"][1]["feedback"], "Actuator สั่งงาน ไม่ได้วัดค่า")

    def test_mcq_requires_exactly_one_correct(self):
        bad = dict(MCQ, options=[{"text": "A"}, {"text": "B"}])
        self.assertFalse(normalize_check_content(bad)[0])
        bad = dict(MCQ, options=[{"text": "A", "is_correct": True}, {"text": "B", "is_correct": True}])
        self.assertFalse(normalize_check_content(bad)[0])

    def test_mcq_requires_two_options_and_skips_blank(self):
        bad = dict(MCQ, options=[{"text": "A", "is_correct": True}, {"text": "   "}])
        ok, _, err = normalize_check_content(bad)
        self.assertFalse(ok)
        self.assertIn("2", err)

    def test_requires_question_text(self):
        self.assertFalse(normalize_check_content(dict(MCQ, question_text="  "))[0])

    def test_true_false_fixed_labels(self):
        ok, saved, err = normalize_check_content({
            "question_type": "true_false",
            "question_text": "ESP32 มี Wi-Fi ในตัว",
            "options": [{"is_correct": True, "text": "อะไรก็ได้"}, {"feedback": "มีในตัวนะ"}],
        })
        self.assertTrue(ok, err)
        data = json.loads(saved)
        self.assertEqual([o["text"] for o in data["options"]], ["ถูก", "ผิด"])
        self.assertEqual([o["id"] for o in data["options"]], ["true", "false"])
        self.assertTrue(data["options"][0]["is_correct"])

    def test_short_answer_requires_accepted(self):
        self.assertFalse(normalize_check_content(dict(SHORT, accepted_answers=[" "]))[0])
        self.assertTrue(normalize_check_content(SHORT)[0])

    def test_rejects_non_json(self):
        self.assertFalse(normalize_check_content("not json")[0])


class TestInlineCheckFlow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        cls.client = cls.app.test_client()
        run = uuid.uuid4().hex[:8]

        student_role = Role.query.filter_by(role_name="student").first()
        instructor_role = Role.query.filter_by(role_name="instructor").first()
        cls.instructor = User(email=f"inst_check_{run}@test.com", status="active")
        cls.instructor.set_password("SecurePass123!")
        if instructor_role:
            cls.instructor.roles = [instructor_role]
        cls.student = User(email=f"std_check_{run}@test.com", status="active")
        cls.student.set_password("SecurePass123!")
        if student_role:
            cls.student.roles = [student_role]
        db.session.add_all([cls.instructor, cls.student])
        db.session.flush()

        cls.course = Classroom(instructor_id=cls.instructor.user_id, title=f"Inline check {run}", status="active")
        db.session.add(cls.course)
        db.session.flush()
        cls.l1 = Lesson(classroom_id=cls.course.classroom_id, title="L1", sequence_no=1, status="published")
        cls.l2 = Lesson(classroom_id=cls.course.classroom_id, title="L2", sequence_no=2, status="published")
        db.session.add_all([cls.l1, cls.l2])
        db.session.flush()

        cls.mcq = Content(lesson_id=cls.l1.lesson_id, content_type="check", sequence_no=1,
                          content_data=normalize_check_content(MCQ)[1])
        cls.short = Content(lesson_id=cls.l1.lesson_id, content_type="check", sequence_no=2,
                            content_data=normalize_check_content(SHORT)[1])
        cls.l2_check = Content(lesson_id=cls.l2.lesson_id, content_type="check", sequence_no=1,
                               content_data=normalize_check_content(MCQ)[1])
        db.session.add_all([cls.mcq, cls.short, cls.l2_check])
        db.session.add(ClassroomMember(classroom_id=cls.course.classroom_id, user_id=cls.student.user_id, status="enrolled"))
        db.session.commit()

        cls.student_headers = {"Authorization": f"Bearer {create_access_token(identity=str(cls.student.user_id))}"}
        cls.instructor_headers = {"Authorization": f"Bearer {create_access_token(identity=str(cls.instructor.user_id))}"}

    @classmethod
    def tearDownClass(cls):
        try:
            u_ids = [cls.student.user_id, cls.instructor.user_id]
            ContentCheckAnswer.query.filter(ContentCheckAnswer.user_id.in_(u_ids)).delete(synchronize_session=False)
            LessonProgress.query.filter(LessonProgress.user_id.in_(u_ids)).delete(synchronize_session=False)
            LearningActivity.query.filter(LearningActivity.user_id.in_(u_ids)).delete(synchronize_session=False)
            db.session.delete(db.session.get(Classroom, cls.course.classroom_id))
            db.session.flush()
            User.query.filter(User.user_id.in_(u_ids)).delete(synchronize_session=False)
            db.session.commit()
        finally:
            db.session.remove()
            cls.ctx.pop()

    def setUp(self):
        ContentCheckAnswer.query.filter_by(user_id=self.student.user_id).delete(synchronize_session=False)
        LessonProgress.query.filter_by(user_id=self.student.user_id).delete(synchronize_session=False)
        db.session.commit()

    def _answer(self, content, payload, headers=None):
        return self.client.post(
            f"/api/v1/contents/{content.content_id}/check-answer",
            json=payload,
            headers=headers or self.student_headers,
        )

    def _lesson_contents(self, headers):
        res = self.client.get(f"/api/v1/lessons/{self.l1.lesson_id}", headers=headers)
        self.assertEqual(res.status_code, 200, res.get_json())
        body = res.get_json()
        return body["lesson"]["contents"], body["lesson"].get("progress")

    def test_student_does_not_receive_answers(self):
        contents, _ = self._lesson_contents(self.student_headers)
        checks = [c for c in contents if c["content_type"] == "check"]
        self.assertEqual(len(checks), 2)
        for c in checks:
            raw = c["content_data"]
            self.assertNotIn("is_correct", raw)
            self.assertNotIn("explanation", raw)
            self.assertNotIn("accepted_answers", raw)
            self.assertNotIn("MQTT", raw)
            self.assertNotIn("feedback", raw)
        mcq_view = json.loads(next(c for c in checks if c["content_id"] == str(self.mcq.content_id))["content_data"])
        self.assertEqual([o["id"] for o in mcq_view["options"]], ["a", "b"])

    def test_instructor_receives_answers(self):
        contents, _ = self._lesson_contents(self.instructor_headers)
        mcq = json.loads(next(c for c in contents if c["content_id"] == str(self.mcq.content_id))["content_data"])
        self.assertTrue(mcq["options"][0]["is_correct"])
        self.assertEqual(mcq["explanation"], MCQ["explanation"])

    def test_wrong_answer_hides_solution_and_hints(self):
        # ตอบผิด: บอกแค่ว่ายังไม่ผ่าน ไม่ส่งเฉลย คำใบ้รายตัวเลือก หรือคำอธิบาย
        res = self._answer(self.mcq, {"option_id": "b"})
        self.assertEqual(res.status_code, 200, res.get_json())
        result = res.get_json()["result"]
        self.assertFalse(result["is_correct"])
        self.assertIsNone(result["correct_option_id"])
        self.assertEqual(result["feedback"], "")
        self.assertEqual(result["explanation"], "")

    def test_wrong_short_answer_hides_accepted_answers(self):
        res = self._answer(self.short, {"text_answer": "HTTP"})
        result = res.get_json()["result"]
        self.assertFalse(result["is_correct"])
        self.assertIsNone(result["accepted_answers"])
        self.assertEqual(result["explanation"], "")
        self.assertNotIn("MQTT", json.dumps(result, ensure_ascii=False))

    def test_correct_answer_shows_explanation(self):
        res = self._answer(self.mcq, {"option_id": "a"})
        result = res.get_json()["result"]
        self.assertTrue(result["is_correct"])
        self.assertEqual(result["explanation"], MCQ["explanation"])

    def test_retry_keeps_first_result(self):
        self._answer(self.mcq, {"option_id": "b"})
        res = self._answer(self.mcq, {"option_id": "a"})
        self.assertTrue(res.get_json()["result"]["is_correct"])
        row = ContentCheckAnswer.query.filter_by(user_id=self.student.user_id, content_id=self.mcq.content_id).one()
        self.assertEqual(row.attempts, 2)
        self.assertFalse(row.first_is_correct)
        self.assertTrue(row.is_correct)

    def test_short_answer_ignores_case_and_spaces(self):
        res = self._answer(self.short, {"text_answer": "  mqtt "})
        self.assertTrue(res.get_json()["result"]["is_correct"])

    def test_invalid_option_rejected(self):
        res = self._answer(self.mcq, {"option_id": "zzz"})
        self.assertEqual(res.status_code, 400)
        res = self._answer(self.mcq, {})
        self.assertEqual(res.status_code, 400)

    def test_complete_requires_all_checks_answered(self):
        _, progress = self._lesson_contents(self.student_headers)
        self.assertEqual(progress["checks_remaining"], 2)
        self.assertFalse(progress["can_complete"])

        res = self.client.post(f"/api/v1/lessons/{self.l1.lesson_id}/complete", headers=self.student_headers)
        self.assertEqual(res.status_code, 400)
        self.assertIn("2 ข้อ", res.get_json()["message"])

        # ตอบผิดก็นับว่าตอบแล้ว
        self._answer(self.mcq, {"option_id": "b"})
        res = self._answer(self.short, {"text_answer": "HTTP"})
        progress = res.get_json()["progress"]
        self.assertEqual(progress["checks_remaining"], 0)
        self.assertTrue(progress["can_complete"])

        res = self.client.post(f"/api/v1/lessons/{self.l1.lesson_id}/complete", headers=self.student_headers)
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertEqual(res.get_json()["next_lesson_id"], str(self.l2.lesson_id))

    def test_instructor_preview_answer_not_saved(self):
        res = self._answer(self.mcq, {"option_id": "a"}, headers=self.instructor_headers)
        self.assertEqual(res.status_code, 200)
        body = res.get_json()
        self.assertTrue(body["result"]["is_correct"])
        self.assertFalse(body["saved"])
        self.assertIsNone(
            ContentCheckAnswer.query.filter_by(user_id=self.instructor.user_id, content_id=self.mcq.content_id).first()
        )

    def test_locked_lesson_cannot_be_answered(self):
        res = self._answer(self.l2_check, {"option_id": "a"})
        self.assertEqual(res.status_code, 403)

    def test_service_rejects_non_check_content(self):
        with self.assertRaises(LessonServiceError) as cm:
            LessonService.answer_check(str(uuid.uuid4()), self.student, {"option_id": "a"})
        self.assertEqual(cm.exception.status_code, 404)

    def test_add_content_validates_check(self):
        res = self.client.post(
            f"/api/v1/lessons/{self.l2.lesson_id}/contents",
            json={"content_type": "check", "content_data": json.dumps(dict(MCQ, options=[{"text": "A"}, {"text": "B"}]))},
            headers=self.instructor_headers,
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("ถูก 1 ข้อ", res.get_json()["message"])


if __name__ == "__main__":
    unittest.main()
