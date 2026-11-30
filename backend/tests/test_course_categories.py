# =====================================================================
# test_course_categories.py
# หมวดหมู่คอร์ส: ดูรายการ / เลือกหมวดเดิม / พิมพ์ชื่อใหม่เพื่อเพิ่มหมวด / เอาหมวดออก
#   cd backend
#   pytest tests/test_course_categories.py -v
# =====================================================================

import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.config import TestingPostgresConfig
from app.extensions import db
from app.models.classroom import Classroom, CourseCategory
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile

PREFIX = "cat_"
URL = "/api/v1/classrooms"


def _ensure_user(email, role_names):
    user = User.query.filter_by(email=email).first()
    if not user:
        user = User(email=email)
        user.set_password("Password123")
        db.session.add(user)
        db.session.flush()
        db.session.add(UserProfile(user_id=user.user_id, display_name=email.split("@")[0]))
    user.status = "active"
    user.roles = [Role.query.filter_by(role_name=n).first() for n in role_names]
    return user


class TestCourseCategories(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(config_class=TestingPostgresConfig)
        cls.client = cls.app.test_client()
        with cls.app.app_context():
            seed_default_roles()
            owner = _ensure_user(PREFIX + "owner@test.com", ["instructor"])
            db.session.commit()
            cls.headers = {"Authorization": f"Bearer {create_access_token(identity=str(owner.user_id))}"}

    def setUp(self):
        self._cleanup()

    def tearDown(self):
        self._cleanup()

    def _cleanup(self):
        with self.app.app_context():
            for c in Classroom.query.filter(Classroom.title.like(PREFIX + "%")).all():
                db.session.delete(c)
            CourseCategory.query.filter(CourseCategory.name.ilike(PREFIX + "%")).delete(synchronize_session=False)
            db.session.commit()

    def _create(self, title, **extra):
        res = self.client.post(URL, headers=self.headers, json={"title": PREFIX + title, **extra})
        self.assertEqual(res.status_code, 201, res.get_json())
        return res.get_json()["classroom"]

    def test_new_category_name_creates_category(self):
        course = self._create("a", category_name=PREFIX + "Robotics")
        self.assertEqual(course["category_name"], PREFIX + "Robotics")
        names = [c["name"] for c in self.client.get(f"{URL}/categories").get_json()["categories"]]
        self.assertIn(PREFIX + "Robotics", names)

    def test_same_name_reuses_category_case_insensitive(self):
        a = self._create("a", category_name=PREFIX + "Robotics")
        b = self._create("b", category_name="  " + PREFIX.upper() + "robotics ")
        self.assertEqual(a["category_id"], b["category_id"])
        with self.app.app_context():
            self.assertEqual(CourseCategory.query.filter(CourseCategory.name.ilike(PREFIX + "%")).count(), 1)

    def test_update_change_and_clear_category(self):
        course = self._create("a")
        self.assertIsNone(course["category_id"])
        res = self.client.put(f"{URL}/{course['classroom_id']}", headers=self.headers,
                              json={"category_name": PREFIX + "AI"})
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertEqual(res.get_json()["classroom"]["category_name"], PREFIX + "AI")
        res = self.client.put(f"{URL}/{course['classroom_id']}", headers=self.headers, json={"category_name": ""})
        self.assertIsNone(res.get_json()["classroom"]["category_id"])

    def test_category_name_too_long_rejected(self):
        res = self.client.post(URL, headers=self.headers,
                               json={"title": PREFIX + "a", "category_name": PREFIX + "x" * 200})
        self.assertEqual(res.status_code, 400)

    def test_categories_list_is_public(self):
        res = self.client.get(f"{URL}/categories")
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.get_json()["categories"], list)


if __name__ == "__main__":
    unittest.main()
