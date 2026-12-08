"""ข้อ 1.7 กำหนดอายุสิทธิ์การใช้งาน (Super Admin กำหนด, login ตรวจ, Token เดิมใช้ต่อไม่ได้)"""
import unittest
from datetime import datetime, timedelta, timezone

from app import create_app
from app.extensions import db
from app.models.admin import AuditLog
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile

API = "/api/v1"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-access-expiry-0123456789abcdef"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestAccessExpiry(unittest.TestCase):
    PASSWORD = "Password123!"

    def setUp(self):
        self.app = create_app(SQLiteConfig)
        self.c = self.app.test_client()
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@expiry.test", status="active")
            u.set_password(self.PASSWORD)
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        self.sa = user("superadmin", "super_admin")
        self.admin = user("admin", "admin")
        self.stu = user("stu", "student")
        db.session.commit()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def login(self, u):
        return self.c.post(f"{API}/auth/login", json={"email": u.email, "password": self.PASSWORD})

    def token(self, u):
        res = self.login(u)
        self.assertEqual(res.status_code, 200, res.get_json())
        return {"Authorization": f"Bearer {res.get_json()['access_token']}"}

    def set_expiry(self, headers, target, value):
        return self.c.put(f"{API}/admin/users/{target.user_id}/access-expiry", json={"expires_at": value}, headers=headers)

    def test_future_expiry_still_logs_in(self):
        sa = self.token(self.sa)
        future = (datetime.now(timezone.utc) + timedelta(days=30)).strftime("%Y-%m-%d")
        res = self.set_expiry(sa, self.stu, future)
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertFalse(res.get_json()["user"]["access_expired"])
        self.assertIsNotNone(res.get_json()["user"]["access_expires_at"])
        self.assertEqual(self.login(self.stu).status_code, 200)

    def test_expired_user_cannot_login_and_old_token_stops_working(self):
        stu = self.token(self.stu)
        self.assertEqual(self.c.get(f"{API}/student/dashboard", headers=stu).status_code, 200)

        sa = self.token(self.sa)
        past = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")
        res = self.set_expiry(sa, self.stu, past)
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.get_json()["user"]["access_expired"])

        res = self.login(self.stu)
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.get_json()["code"], "ACCESS_EXPIRED")
        self.assertEqual(self.c.get(f"{API}/student/dashboard", headers=stu).status_code, 401)

        failed = AuditLog.query.filter_by(action="USER_LOGIN_FAILED").all()
        self.assertTrue(any((a.details or {}).get("reason") == "access_expired" for a in failed))
        changed = AuditLog.query.filter_by(action="USER_ACCESS_EXPIRY_CHANGED").first()
        self.assertIsNotNone(changed)

    def test_clear_expiry_restores_login(self):
        sa = self.token(self.sa)
        past = (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")
        self.set_expiry(sa, self.stu, past)
        self.assertEqual(self.login(self.stu).status_code, 403)
        res = self.set_expiry(sa, self.stu, None)
        self.assertEqual(res.status_code, 200)
        self.assertIsNone(res.get_json()["user"]["access_expires_at"])
        self.assertEqual(self.login(self.stu).status_code, 200)

    def test_only_super_admin_and_not_on_super_admin(self):
        admin = self.token(self.admin)
        self.assertEqual(self.set_expiry(admin, self.stu, "2030-01-01").status_code, 403)
        sa = self.token(self.sa)
        self.assertEqual(self.set_expiry(sa, self.sa, "2020-01-01").status_code, 403)
        self.assertEqual(self.set_expiry(sa, self.stu, "01/01/2030").status_code, 400)

    def test_date_means_end_of_day_bangkok(self):
        sa = self.token(self.sa)
        res = self.set_expiry(sa, self.stu, "2030-01-15")
        stored = datetime.fromisoformat(res.get_json()["user"]["access_expires_at"])
        self.assertEqual(stored.astimezone(timezone(timedelta(hours=7))).strftime("%Y-%m-%d %H:%M"), "2030-01-15 23:59")


if __name__ == "__main__":
    unittest.main()
