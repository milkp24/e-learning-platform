"""หน้าแรกผู้เรียน: ภารกิจต้องมาจากคอร์สที่ลงทะเบียนเท่านั้น และลิงก์ไปแบบฝึกหัดได้"""
import unittest
import uuid

from app import create_app
from app.extensions import db
from app.models.classroom import Classroom, ClassroomMember
from app.models.gamification import Mission
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile

API = "/api/v1"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-student-missions-0123456789abcd"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestStudentDashboardMissions(unittest.TestCase):
    PASSWORD = "Password123!"

    def setUp(self):
        self.app = create_app(SQLiteConfig)
        self.c = self.app.test_client()
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        seed_default_roles()
        from app.services.iot101_seed_service import seed_iot101_course
        self.iot_id = uuid.UUID(seed_iot101_course()["course_id"])
        db.session.add(Mission(title="ภารกิจของคอร์สอื่น", reward_xp=999))
        self.users = {}
        for key in ("enrolled", "other"):
            u = User(email=f"{key}@missions.test", status="active")
            u.set_password(self.PASSWORD)
            u.roles = [Role.query.filter_by(role_name="student").first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            self.users[key] = u
        db.session.add(ClassroomMember(classroom_id=self.iot_id, user_id=self.users["enrolled"].user_id))
        db.session.commit()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def dashboard(self, key):
        res = self.c.post(f"{API}/auth/login", json={"email": self.users[key].email, "password": self.PASSWORD})
        headers = {"Authorization": f"Bearer {res.get_json()['access_token']}"}
        res = self.c.get(f"{API}/student/dashboard", headers=headers)
        self.assertEqual(res.status_code, 200)
        return res.get_json()

    def test_enrolled_student_sees_only_course_missions_with_links(self):
        quests = self.dashboard("enrolled")["dailyQuests"]
        self.assertTrue(quests)
        self.assertNotIn("ภารกิจของคอร์สอื่น", [q["title"] for q in quests])
        for q in quests:
            self.assertEqual(q["course_id"], str(self.iot_id))
            self.assertTrue(q["exercise_id"])

    def test_not_enrolled_student_sees_no_missions(self):
        self.assertEqual(self.dashboard("other")["dailyQuests"], [])


if __name__ == "__main__":
    unittest.main()
