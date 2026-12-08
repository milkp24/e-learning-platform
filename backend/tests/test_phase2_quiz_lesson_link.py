# =====================================================================
# test_phase2_quiz_lesson_link.py
# Phase 2 ข้อ 15 / UAT-046: แบบทดสอบท้ายบท
# - ผูกแบบทดสอบกับบทเรียนได้เฉพาะบทในคอร์สเดียวกัน (สร้าง/แก้ไข)
# - รายการแบบทดสอบของคอร์สบอกชื่อบทและสถานะล็อกของผู้ใช้
# - ผู้เรียนเริ่มแบบทดสอบของบทที่ยังล็อกไม่ได้ ผู้สอนเจ้าของคอร์สเริ่มได้เสมอ
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.progress import LessonProgress


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-phase2-quiz-lesson-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestQuizLessonLink(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.client = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@quizlink.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.owner = user("owner", "instructor")
        cls.student = user("student", "student")
        db.session.flush()

        cls.course = Classroom(instructor_id=cls.owner.user_id, title="คอร์สทดสอบท้ายบท", status="active")
        cls.other_course = Classroom(instructor_id=cls.owner.user_id, title="คอร์สอื่น", status="active")
        db.session.add_all([cls.course, cls.other_course])
        db.session.flush()
        cls.l1 = Lesson(classroom_id=cls.course.classroom_id, title="บทที่ 1", sequence_no=1, status="published")
        cls.l2 = Lesson(classroom_id=cls.course.classroom_id, title="บทที่ 2", sequence_no=2, status="published")
        cls.other_lesson = Lesson(classroom_id=cls.other_course.classroom_id, title="บทของคอร์สอื่น", sequence_no=1, status="published")
        db.session.add_all([cls.l1, cls.l2, cls.other_lesson])
        db.session.add(ClassroomMember(classroom_id=cls.course.classroom_id, user_id=cls.student.user_id, status="enrolled"))
        db.session.commit()

        cls.h_owner = {"Authorization": f"Bearer {create_access_token(identity=str(cls.owner.user_id))}"}
        cls.h_student = {"Authorization": f"Bearer {create_access_token(identity=str(cls.student.user_id))}"}

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    def _create(self, **extra):
        body = {"title": "แบบทดสอบท้ายบท", "course_id": str(self.course.classroom_id), **extra}
        return self.client.post("/api/v1/quizzes", json=body, headers=self.h_owner)

    def test_01_create_with_lesson_of_same_course(self):
        res = self._create(lesson_id=str(self.l2.lesson_id))
        self.assertEqual(res.status_code, 201, res.get_json())
        self.assertEqual(res.get_json()["quiz"]["lesson_id"], str(self.l2.lesson_id))

    def test_02_reject_lesson_from_other_course(self):
        res = self._create(lesson_id=str(self.other_lesson.lesson_id))
        self.assertEqual(res.status_code, 400)
        self.assertIn("ไม่ได้อยู่ในคอร์สนี้", res.get_json()["message"])

    def test_03_update_can_link_and_unlink_lesson(self):
        quiz_id = self._create().get_json()["quiz"]["quiz_id"]
        res = self.client.put(f"/api/v1/quizzes/{quiz_id}", json={"lesson_id": str(self.l1.lesson_id)}, headers=self.h_owner)
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertEqual(res.get_json()["quiz"]["lesson_id"], str(self.l1.lesson_id))

        res = self.client.put(f"/api/v1/quizzes/{quiz_id}", json={"lesson_id": str(self.other_lesson.lesson_id)}, headers=self.h_owner)
        self.assertEqual(res.status_code, 400)

        res = self.client.put(f"/api/v1/quizzes/{quiz_id}", json={"lesson_id": None}, headers=self.h_owner)
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.get_json()["quiz"]["lesson_id"])

    def test_04_list_shows_lesson_title_and_lock_state(self):
        quiz_id = self._create(title="ท้ายบท 2", lesson_id=str(self.l2.lesson_id)).get_json()["quiz"]["quiz_id"]
        # แบบทดสอบที่ยังไม่มีคำถามจะไม่แสดงให้ผู้เรียน จึงเพิ่มคำถาม 1 ข้อก่อน
        res = self.client.post(f"/api/v1/quizzes/{quiz_id}/questions", headers=self.h_owner, json={
            "question_text": "1+1", "question_type": "short_answer", "options": ["2"]})
        self.assertIn(res.status_code, (200, 201))
        res = self.client.get(f"/api/v1/classrooms/{self.course.classroom_id}/quizzes", headers=self.h_student)
        self.assertEqual(res.status_code, 200)
        quiz = next(q for q in res.get_json()["quizzes"] if q["title"] == "ท้ายบท 2")
        self.assertEqual(quiz["lesson_title"], "บทที่ 2")
        self.assertTrue(quiz["is_locked"])

        res = self.client.get(f"/api/v1/classrooms/{self.course.classroom_id}/quizzes", headers=self.h_owner)
        quiz = next(q for q in res.get_json()["quizzes"] if q["title"] == "ท้ายบท 2")
        self.assertFalse(quiz["is_locked"])

    def test_05_student_cannot_start_locked_lesson_quiz_until_previous_done(self):
        quiz_id = self._create(title="ล็อกท้ายบท 2", lesson_id=str(self.l2.lesson_id)).get_json()["quiz"]["quiz_id"]

        res = self.client.post(f"/api/v1/quizzes/{quiz_id}/attempts", headers=self.h_student)
        self.assertEqual(res.status_code, 403)
        self.assertIn("ยังล็อกอยู่", res.get_json()["message"])

        # ผู้สอนเจ้าของคอร์สเริ่มได้เสมอ
        res = self.client.post(f"/api/v1/quizzes/{quiz_id}/attempts", headers=self.h_owner)
        self.assertIn(res.status_code, (200, 201), res.get_json())

        # เรียนบทที่ 1 จบแล้ว บทที่ 2 ปลดล็อก
        db.session.add(LessonProgress(user_id=self.student.user_id, lesson_id=self.l1.lesson_id, status="completed"))
        db.session.commit()
        res = self.client.post(f"/api/v1/quizzes/{quiz_id}/attempts", headers=self.h_student)
        self.assertIn(res.status_code, (200, 201), res.get_json())

    def test_06_first_lesson_quiz_is_open(self):
        quiz_id = self._create(title="ท้ายบท 1", lesson_id=str(self.l1.lesson_id)).get_json()["quiz"]["quiz_id"]
        res = self.client.post(f"/api/v1/quizzes/{quiz_id}/attempts", headers=self.h_student)
        self.assertIn(res.status_code, (200, 201), res.get_json())


if __name__ == "__main__":
    unittest.main()
