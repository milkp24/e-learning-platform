# =====================================================================
# test_school_member_import.py
# นำเข้าสมาชิกโรงเรียนจาก CSV (จับคู่บัญชีที่มีอยู่ด้วยอีเมล)
#   POST /admin/schools/:id/members/import {rows, dry_run}
# ใช้ SQLite in-memory:  pytest tests/test_school_member_import.py -v
# =====================================================================

import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.school import School, SchoolUser, SchoolClassroom, ClassroomStudent, Student

API = "/api/v1"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-member-import-0123456789abcd"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestSchoolMemberImport(unittest.TestCase):
    def setUp(self):
        self.app = create_app(SQLiteConfig)
        self.client = self.app.test_client()
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role="student"):
            u = User(email=f"{key}@imp.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        self.admin = user("admin", "admin")
        self.s1, self.s2, self.t1, self.old = user("s1"), user("s2"), user("t1", "instructor"), user("old")
        self.school = School(name="โรงเรียน IMP", code="IMP-1", status="active")
        db.session.add(self.school)
        db.session.flush()
        self.m41 = SchoolClassroom(school_id=self.school.school_id, classroom_name="ม.4/1", grade_level="ม.4")
        self.m51 = SchoolClassroom(school_id=self.school.school_id, classroom_name="ม.5/1", grade_level="ม.5")
        db.session.add_all([self.m41, self.m51])
        db.session.add(SchoolUser(school_id=self.school.school_id, user_id=self.old.user_id, role="student"))
        db.session.commit()
        self.h = {"Authorization": f"Bearer {create_access_token(identity=str(self.admin.user_id))}"}

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def post(self, rows, dry_run):
        return self.client.post(f"{API}/admin/schools/{self.school.school_id}/members/import",
                                headers=self.h, json={"rows": rows, "dry_run": dry_run})

    ROWS = [
        {"email": "s1@imp.test", "role": "", "classroom": "ม.4/1"},
        {"email": "S2@IMP.TEST", "role": "นักเรียน", "classroom": "ม.4/1; ม.5/1"},
        {"email": "t1@imp.test", "role": "teacher", "classroom": ""},
        {"email": "old@imp.test", "role": "", "classroom": ""},          # สมาชิกเดิม ไม่เปลี่ยน
        {"email": "ghost@imp.test", "role": "", "classroom": ""},        # ไม่มีบัญชี
        {"email": "s1@imp.test", "role": "", "classroom": ""},           # อีเมลซ้ำในไฟล์
        {"email": "t1x@imp", "role": "", "classroom": ""},               # รูปแบบผิด
        {"email": "old@imp.test", "role": "boss", "classroom": ""},      # ซ้ำ (ตรวจก่อนบทบาท)
    ]

    def test_dry_run_reports_without_saving(self):
        r = self.post(self.ROWS, True)
        self.assertEqual(r.status_code, 200, r.get_json())
        body = r.get_json()
        self.assertFalse(body["applied"])
        status = [x["status"] for x in body["rows"]]
        self.assertEqual(status, ["add", "add", "add", "unchanged", "error", "error", "error", "error"])
        self.assertEqual(body["summary"], {"add": 3, "update": 0, "unchanged": 1, "error": 4})
        self.assertEqual(SchoolUser.query.filter_by(school_id=self.school.school_id).count(), 1)  # ไม่บันทึก

    def test_apply_adds_members_and_classrooms(self):
        r = self.post(self.ROWS, False)
        self.assertTrue(r.get_json()["applied"], r.get_json())
        roles = {m.user_id: m.role for m in SchoolUser.query.filter_by(school_id=self.school.school_id)}
        self.assertEqual(roles[self.s1.user_id], "student")
        self.assertEqual(roles[self.t1.user_id], "teacher")
        st2 = Student.query.filter_by(user_id=self.s2.user_id).first()
        self.assertEqual(ClassroomStudent.query.filter_by(student_id=st2.student_id).count(), 2)

        # นำเข้าซ้ำ: ไม่มีอะไรเปลี่ยน, เพิ่มห้องใหม่ = update (ไม่ถอดห้องเดิม)
        again = self.post([{"email": "s1@imp.test", "classroom": "ม.4/1"},
                           {"email": "s1@imp.test", "classroom": "ม.5/1"}], True).get_json()
        self.assertEqual([x["status"] for x in again["rows"]], ["unchanged", "error"])
        upd = self.post([{"email": "s1@imp.test", "classroom": "ม.5/1"}], False).get_json()
        self.assertEqual(upd["summary"]["update"], 1)
        st1 = Student.query.filter_by(user_id=self.s1.user_id).first()
        self.assertEqual(ClassroomStudent.query.filter_by(student_id=st1.student_id).count(), 2)

    def test_row_rules(self):
        body = self.post([
            {"email": "s1@imp.test", "role": "teacher", "classroom": "ม.4/1"},   # ห้องเฉพาะนักเรียน
            {"email": "s2@imp.test", "role": "", "classroom": "ม.6/9"},          # ไม่มีห้อง
            {"email": "old@imp.test", "role": "ครู", "classroom": ""},           # เปลี่ยนบทบาท
        ], True).get_json()
        self.assertEqual([x["status"] for x in body["rows"]], ["error", "error", "update"])
        self.assertIn("ม.6/9", body["rows"][1]["message"])

    def test_requires_rows_and_limit(self):
        self.assertEqual(self.post([], True).status_code, 400)
        self.assertEqual(self.post([{"email": "a@b.co"}] * 1001, True).status_code, 400)


if __name__ == "__main__":
    unittest.main()
