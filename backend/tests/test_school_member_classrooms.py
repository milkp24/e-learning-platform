# =====================================================================
# test_school_member_classrooms.py
# ใส่สมาชิกโรงเรียนเข้าห้องเรียน (PUT /admin/schools/:id/members/:mid/classrooms)
# แล้วระดับชั้นของห้องต้องเปิดสิทธิ์คอร์สที่จำกัดชั้นปีได้จริง
# ใช้ SQLite in-memory:  pytest tests/test_school_member_classrooms.py -v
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
    JWT_SECRET_KEY = "test-secret-key-member-classrooms-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestSchoolMemberClassrooms(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.client = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@mc.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.admin = user("admin", "admin")
        cls.student = user("stu", "student")
        cls.school = School(name="โรงเรียน MC", code="MC-1", status="active")
        cls.other = School(name="โรงเรียนอื่น", code="MC-2", status="active")
        db.session.add_all([cls.school, cls.other])
        db.session.flush()
        cls.m4 = SchoolClassroom(school_id=cls.school.school_id, classroom_name="ม.4/1", grade_level="ม.4")
        cls.m5 = SchoolClassroom(school_id=cls.school.school_id, classroom_name="ม.5/2", grade_level="ม.5")
        cls.foreign = SchoolClassroom(school_id=cls.other.school_id, classroom_name="ม.4/9", grade_level="ม.4")
        db.session.add_all([cls.m4, cls.m5, cls.foreign])
        cls.membership = SchoolUser(school_id=cls.school.school_id, user_id=cls.student.user_id, role="student")
        db.session.add(cls.membership)
        db.session.commit()

        cls.h_admin = {"Authorization": f"Bearer {create_access_token(identity=str(cls.admin.user_id))}"}
        cls.h_stu = {"Authorization": f"Bearer {create_access_token(identity=str(cls.student.user_id))}"}

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    def put(self, ids, headers=None):
        url = f"{API}/admin/schools/{self.school.school_id}/members/{self.membership.school_user_id}/classrooms"
        return self.client.put(url, headers=headers or self.h_admin, json={"classroom_ids": [str(i) for i in ids]})

    def members(self):
        r = self.client.get(f"{API}/admin/schools/{self.school.school_id}/members", headers=self.h_admin)
        self.assertEqual(r.status_code, 200, r.get_json())
        return {m["user_id"]: m for m in r.get_json()["members"]}

    def test_assign_replace_and_clear(self):
        r = self.put([self.m4.classroom_id, self.m5.classroom_id])
        self.assertEqual(r.status_code, 200, r.get_json())
        names = [c["classroom_name"] for c in self.members()[str(self.student.user_id)]["classrooms"]]
        self.assertEqual(names, ["ม.4/1", "ม.5/2"])  # อยู่ได้หลายห้อง
        self.assertIsNotNone(Student.query.filter_by(user_id=self.student.user_id).first())  # สร้างโปรไฟล์ให้

        self.assertEqual(self.put([self.m5.classroom_id]).status_code, 200)  # แทนที่ทั้งชุด
        names = [c["classroom_name"] for c in self.members()[str(self.student.user_id)]["classrooms"]]
        self.assertEqual(names, ["ม.5/2"])

        self.assertEqual(self.put([]).status_code, 200)
        self.assertEqual(self.members()[str(self.student.user_id)]["classrooms"], [])

    def test_rejects_classroom_of_other_school(self):
        r = self.put([self.foreign.classroom_id])
        self.assertEqual(r.status_code, 400)

    def test_student_cannot_assign(self):
        self.assertIn(self.put([self.m4.classroom_id], headers=self.h_stu).status_code, (401, 403))

    def test_classroom_grade_opens_grade_limited_course(self):
        r = self.client.post(f"{API}/classrooms", headers=self.h_admin, json={
            "title": "คอร์ส ม.4 เท่านั้น", "status": "active", "visibility": "public",
            "school_access": {"mode": "selected", "schools": [{"school_id": str(self.school.school_id), "grades": ["ม.4"]}]},
        })
        self.assertEqual(r.status_code, 201, r.get_json())
        cid = r.get_json()["classroom"]["classroom_id"]

        self.put([self.m5.classroom_id])
        self.assertNotEqual(self.client.get(f"{API}/classrooms/{cid}", headers=self.h_stu).status_code, 200)
        self.put([self.m4.classroom_id])
        self.assertEqual(self.client.get(f"{API}/classrooms/{cid}", headers=self.h_stu).status_code, 200)

    def test_remove_member_also_leaves_classrooms(self):
        extra = User(email="leave@mc.test", status="active")
        extra.set_password("Password123")
        db.session.add(extra)
        db.session.flush()
        mem = SchoolUser(school_id=self.school.school_id, user_id=extra.user_id, role="student")
        db.session.add(mem)
        db.session.commit()
        url = f"{API}/admin/schools/{self.school.school_id}/members/{mem.school_user_id}"
        self.assertEqual(self.client.put(f"{url}/classrooms", headers=self.h_admin,
                                         json={"classroom_ids": [str(self.m4.classroom_id)]}).status_code, 200)
        self.assertEqual(self.client.delete(url, headers=self.h_admin).status_code, 200)
        st = Student.query.filter_by(user_id=extra.user_id).first()
        self.assertEqual(ClassroomStudent.query.filter_by(student_id=st.student_id).count(), 0)


if __name__ == "__main__":
    unittest.main()
