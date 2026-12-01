# =====================================================================
# test_phase2_exercise_scope_and_lock.py
# Phase 2 ข้อ 1–3, 21: แบบฝึกหัด
# - GET /exercises?scope=manage แสดงเฉพาะแบบฝึกหัดที่ผู้ใช้จัดการได้
# - ผู้เรียนเริ่มแบบฝึกหัดของบทที่ยังล็อกไม่ได้ ผู้สอนเจ้าของคอร์สเริ่มได้เสมอ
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
from app.models.exercise import Exercise


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-phase2-exercise-0123456789ab"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestExerciseScopeAndLock(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.client = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@exscope.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.owner = user("owner", "instructor")
        cls.other = user("other", "instructor")
        cls.student = user("student", "student")
        db.session.flush()

        cls.course = Classroom(instructor_id=cls.owner.user_id, title="คอร์สแบบฝึกหัด", status="active")
        cls.other_course = Classroom(instructor_id=cls.other.user_id, title="คอร์สอาจารย์อื่น", status="active")
        db.session.add_all([cls.course, cls.other_course])
        db.session.flush()
        cls.l1 = Lesson(classroom_id=cls.course.classroom_id, title="บทที่ 1", sequence_no=1, status="published")
        cls.l2 = Lesson(classroom_id=cls.course.classroom_id, title="บทที่ 2", sequence_no=2, status="published")
        cls.ol = Lesson(classroom_id=cls.other_course.classroom_id, title="บทอื่น", sequence_no=1, status="published")
        db.session.add_all([cls.l1, cls.l2, cls.ol])
        db.session.flush()
        cls.ex1 = Exercise(lesson_id=cls.l1.lesson_id, title="แบบฝึกหัดบท 1", status="published")
        cls.ex2 = Exercise(lesson_id=cls.l2.lesson_id, title="แบบฝึกหัดบท 2", status="published")
        cls.ex_other = Exercise(lesson_id=cls.ol.lesson_id, title="แบบฝึกหัดของอาจารย์อื่น", status="published")
        db.session.add_all([cls.ex1, cls.ex2, cls.ex_other])
        db.session.add(ClassroomMember(classroom_id=cls.course.classroom_id, user_id=cls.student.user_id, status="enrolled"))
        db.session.commit()

        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        cls.h_owner, cls.h_student = tok(cls.owner), tok(cls.student)

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    def test_01_manage_scope_lists_only_own_exercises(self):
        res = self.client.get("/api/v1/exercises?scope=manage", headers=self.h_owner)
        self.assertEqual(res.status_code, 200)
        titles = {e["title"] for e in res.get_json()["exercises"]}
        self.assertEqual(titles, {"แบบฝึกหัดบท 1", "แบบฝึกหัดบท 2"})

    def test_02_default_list_still_shows_visible_published(self):
        res = self.client.get("/api/v1/exercises", headers=self.h_owner)
        titles = {e["title"] for e in res.get_json()["exercises"]}
        self.assertIn("แบบฝึกหัดของอาจารย์อื่น", titles)

    def test_03_student_manage_scope_is_empty(self):
        res = self.client.get("/api/v1/exercises?scope=manage", headers=self.h_student)
        self.assertEqual(res.get_json()["exercises"], [])

    def test_04_locked_lesson_exercise_cannot_be_started(self):
        res = self.client.post(f"/api/v1/exercises/{self.ex2.exercise_id}/start", headers=self.h_student)
        self.assertEqual(res.status_code, 403, res.get_json())
        self.assertIn("ยังล็อกอยู่", res.get_json()["message"])

        res = self.client.post(f"/api/v1/exercises/{self.ex2.exercise_id}/start", headers=self.h_owner)
        self.assertIn(res.status_code, (200, 201), res.get_json())

        db.session.add(LessonProgress(user_id=self.student.user_id, lesson_id=self.l1.lesson_id, status="completed"))
        db.session.commit()
        res = self.client.post(f"/api/v1/exercises/{self.ex2.exercise_id}/start", headers=self.h_student)
        self.assertIn(res.status_code, (200, 201), res.get_json())

    def test_06_manage_list_has_course_lesson_and_stats(self):
        """หน้าจัดการแบบฝึกหัด (1.1): ชื่อคอร์ส/บท และสรุปผู้ทำ/ผ่าน/ไม่ผ่าน"""
        self.client.post(f"/api/v1/exercises/{self.ex1.exercise_id}/start", headers=self.h_student)
        self.client.post(f"/api/v1/exercises/{self.ex1.exercise_id}/submit", headers=self.h_student, json={"answers": {}})
        rows = {e["title"]: e for e in self.client.get("/api/v1/exercises?scope=manage", headers=self.h_owner).get_json()["exercises"]}
        ex1 = rows["แบบฝึกหัดบท 1"]
        self.assertEqual(ex1["course_title"], "คอร์สแบบฝึกหัด")
        self.assertEqual(ex1["lesson_title"], "บทที่ 1")
        self.assertGreaterEqual(ex1["stats"]["submissions"], 1)
        self.assertEqual(ex1["stats"]["learners"], 1)

    def test_05_first_lesson_exercise_is_open(self):
        res = self.client.post(f"/api/v1/exercises/{self.ex1.exercise_id}/start", headers=self.h_student)
        self.assertIn(res.status_code, (200, 201), res.get_json())


if __name__ == "__main__":
    unittest.main()
