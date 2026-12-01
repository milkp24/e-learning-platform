# =====================================================================
# test_phase2_audit_log.py
# Phase 2 ข้อ 20: หน้า Audit Log
# - บันทึก Login / Login ไม่สำเร็จ / Logout พร้อม IP Address
# - บันทึกการสร้าง แก้ไข ลบ แบบทดสอบ คำถาม และแบบฝึกหัด
# - ค้นหาและกรองตามผู้ใช้ ประเภทกิจกรรม การกระทำ และช่วงวันที่ + ส่งออก CSV
# - เฉพาะ Super Admin
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest
from datetime import datetime, timedelta, timezone

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.admin import AuditLog
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson

API = "/api/v1"
PASSWORD = "Password123!"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-phase2-audit-log-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestAuditLog(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.c = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role, name):
            u = User(email=f"{key}@audit.test", status="active")
            u.set_password(PASSWORD)
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=name))
            return u

        cls.sa = user("sa", "super_admin", "ผู้ดูแลสูงสุด")
        cls.admin = user("admin", "admin", "แอดมิน")
        cls.inst = user("inst", "instructor", "อาจารย์ใจดี")
        db.session.flush()
        cls.course = Classroom(instructor_id=cls.inst.user_id, title="คอร์ส Log", status="active")
        db.session.add(cls.course)
        db.session.flush()
        cls.lesson = Lesson(classroom_id=cls.course.classroom_id, title="บท 1", sequence_no=1, status="published")
        db.session.add(cls.lesson)
        db.session.commit()
        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        cls.h_sa, cls.h_admin, cls.h_inst = tok(cls.sa), tok(cls.admin), tok(cls.inst)

        env = {"REMOTE_ADDR": "203.0.113.7"}
        cls.c.post(f"{API}/auth/login", json={"email": "inst@audit.test", "password": "Zq9!notMine"}, environ_base=env)
        login = cls.c.post(f"{API}/auth/login", json={"email": "inst@audit.test", "password": PASSWORD}, environ_base=env).get_json()
        cls.c.post(f"{API}/auth/logout", headers={"Authorization": f"Bearer {login['access_token']}"},
                   json={"refresh_token": login.get("refresh_token")}, environ_base=env)

        quiz = cls.c.post(f"{API}/quizzes", headers=cls.h_inst, json={"title": "แบบทดสอบ Log", "course_id": str(cls.course.classroom_id)}).get_json()["quiz"]
        cls.c.post(f"{API}/quizzes/{quiz['quiz_id']}/questions", headers=cls.h_inst,
                   json={"question_text": "1+1", "question_type": "short_answer", "options": ["2"]})
        cls.c.put(f"{API}/quizzes/{quiz['quiz_id']}", headers=cls.h_inst, json={"description": "แก้"})
        cls.c.delete(f"{API}/quizzes/{quiz['quiz_id']}", headers=cls.h_inst)
        ex = cls.c.post(f"{API}/exercises", headers=cls.h_inst, json={"lesson_id": str(cls.lesson.lesson_id), "title": "แบบฝึก Log"}).get_json()
        cls.ex_id = ex.get("exercise", ex)["exercise_id"]

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    def get(self, **params):
        res = self.c.get(f"{API}/admin/audit-logs", headers=self.h_sa, query_string=params)
        self.assertEqual(res.status_code, 200, res.get_json())
        return res.get_json()

    def test_01_only_super_admin(self):
        self.assertEqual(self.c.get(f"{API}/admin/audit-logs", headers=self.h_admin).status_code, 403)
        self.assertEqual(self.c.get(f"{API}/admin/audit-logs", headers=self.h_inst).status_code, 403)
        self.assertEqual(self.c.get(f"{API}/admin/audit-logs/export", headers=self.h_admin).status_code, 403)

    def test_02_login_logout_recorded_with_ip(self):
        actions = {l["action"]: l for l in self.get(category="login")["logs"] + self.get(category="logout")["logs"]}
        for a in ("USER_LOGIN", "USER_LOGIN_FAILED", "USER_LOGOUT"):
            self.assertIn(a, actions)
            self.assertEqual(actions[a]["ip_address"], "203.0.113.7")
        failed = actions["USER_LOGIN_FAILED"]
        self.assertNotIn("Zq9!notMine", str(failed["details_data"]))  # ไม่เก็บรหัสผ่าน
        self.assertEqual(failed["action_label"], "เข้าสู่ระบบไม่สำเร็จ")
        self.assertEqual(actions["USER_LOGIN"]["user_role_label"], "ผู้สอน")
        self.assertEqual(actions["USER_LOGIN"]["user_name"], "อาจารย์ใจดี")

    def test_03_quiz_and_exercise_crud_recorded(self):
        actions = [l["action"] for l in self.get(per_page=100)["logs"]]
        for a in ("QUIZ_CREATED", "QUESTION_CREATED", "QUIZ_UPDATED", "QUIZ_DELETED", "EXERCISE_CREATED"):
            self.assertIn(a, actions)
        created = self.get(action="EXERCISE_CREATED")["logs"][0]
        self.assertEqual(created["entity_id"], self.ex_id)
        self.assertEqual(created["category"], "create")

    def test_04_filters(self):
        deletes = self.get(category="delete")["logs"]
        self.assertTrue(deletes and all(l["category"] == "delete" for l in deletes))
        by_user = self.get(user="ใจดี")["logs"]
        self.assertTrue(by_user and all(l["user_email"] == "inst@audit.test" for l in by_user))
        self.assertEqual(self.get(user="ไม่มีใคร")["total"], 0)
        today = datetime.now(timezone(timedelta(hours=7))).strftime("%Y-%m-%d")
        self.assertGreater(self.get(date_from=today, date_to=today)["total"], 0)
        self.assertEqual(self.get(date_from="2000-01-01", date_to="2000-01-02")["total"], 0)
        bad = self.c.get(f"{API}/admin/audit-logs", headers=self.h_sa, query_string={"date_from": "31/12/2026"})
        self.assertEqual(bad.status_code, 400)
        bad = self.c.get(f"{API}/admin/audit-logs", headers=self.h_sa, query_string={"date_from": "2026-12-02", "date_to": "2026-12-01"})
        self.assertEqual(bad.status_code, 400)

    def test_05_pagination(self):
        page1 = self.get(per_page=2, page=1)
        page2 = self.get(per_page=2, page=2)
        self.assertEqual(len(page1["logs"]), 2)
        self.assertNotEqual(page1["logs"][0]["id"], page2["logs"][0]["id"])
        self.assertGreaterEqual(page1["total_pages"], 2)

    def test_06_options_and_export(self):
        opts = self.c.get(f"{API}/admin/audit-logs/options", headers=self.h_sa).get_json()
        self.assertIn("QUIZ_CREATED", [a["value"] for a in opts["actions"]])
        self.assertIn("login", [c["value"] for c in opts["categories"]])
        res = self.c.get(f"{API}/admin/audit-logs/export", headers=self.h_sa, query_string={"category": "login"})
        self.assertEqual(res.status_code, 200)
        text = res.get_data(as_text=True)
        self.assertTrue(text.startswith("﻿"))
        self.assertIn("เข้าสู่ระบบ", text)
        self.assertNotIn("สร้างแบบทดสอบ", text)

    def test_07_ip_autofilled_for_old_style_logs(self):
        with self.app.test_request_context(environ_base={"REMOTE_ADDR": "198.51.100.9"}):
            db.session.add(AuditLog(user_id=self.sa.user_id, action="SYSTEM_SETTINGS_UPDATED"))
            db.session.commit()
        row = AuditLog.query.filter_by(action="SYSTEM_SETTINGS_UPDATED").first()
        self.assertEqual(row.ip_address, "198.51.100.9")


if __name__ == "__main__":
    unittest.main()
