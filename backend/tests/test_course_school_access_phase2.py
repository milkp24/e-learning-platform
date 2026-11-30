# =====================================================================
# test_course_school_access_phase2.py
# Phase 2: สิทธิ์เข้าคอร์สตามโรงเรียน / ระดับชั้น / รายบุคคล
# ครอบคลุม TC-04 ถึง TC-20 ในเอกสาร Flow และ Mockup ระบบโรงเรียน
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
#   cd backend
#   pytest tests/test_course_school_access_phase2.py -v
# =====================================================================

import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.school import School, SchoolUser, Student, SchoolClassroom, ClassroomStudent
from app.models.course_access import CourseSchoolAccess

URL = "/api/v1/classrooms"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-phase2-school-access-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestCourseSchoolAccess(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.client = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@p2.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.schools = {k: School(name=f"โรงเรียน {k}", code=f"P2-{k}", status="active") for k in "ABCD"}
        db.session.add_all(cls.schools.values())
        db.session.flush()

        cls.u = {
            "owner": user("owner", "instructor"),
            "other_inst": user("other_inst", "instructor"),
            "admin": user("admin", "admin"),
            "a_m4": user("a_m4", "student"),
            "a_m1": user("a_m1", "student"),
            "a_room_m5": user("a_room_m5", "student"),
            "b_m1": user("b_m1", "student"),
            "c_m5": user("c_m5", "student"),
            "none": user("none", "student"),
        }

        def enrol_school(key, school, grade=None):
            db.session.add(SchoolUser(school_id=cls.schools[school].school_id, user_id=cls.u[key].user_id, role="student"))
            st = Student(user_id=cls.u[key].user_id, grade_level=grade)
            db.session.add(st)
            db.session.flush()
            return st

        enrol_school("a_m4", "A", "ม.4")
        enrol_school("a_m1", "A", "ม.1")
        enrol_school("b_m1", "B", "ม.1")
        enrol_school("c_m5", "C", "ม.5")
        # ระดับชั้นมาจากห้องเรียน (ไม่มีในโปรไฟล์นักเรียน)
        st = enrol_school("a_room_m5", "A", None)
        room = SchoolClassroom(school_id=cls.schools["A"].school_id, classroom_name="ม.5/1", grade_level="ม.5")
        db.session.add(room)
        db.session.flush()
        db.session.add(ClassroomStudent(classroom_id=room.classroom_id, student_id=st.student_id))
        db.session.commit()

        cls.h = {k: {"Authorization": f"Bearer {create_access_token(identity=str(v.user_id))}"} for k, v in cls.u.items()}

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    # ---------------------------------------------------------------
    def sid(self, k):
        return str(self.schools[k].school_id)

    def create(self, title, access):
        r = self.client.post(URL, headers=self.h["admin"], json={
            "title": title, "status": "active", "visibility": "public", "school_access": access,
            "instructor_id": str(self.u["owner"].user_id),
        })
        self.assertEqual(r.status_code, 201, r.get_json())
        return r.get_json()["classroom"]["classroom_id"]

    def sees(self, key, cid):
        headers = self.h.get(key, {})
        detail = self.client.get(f"{URL}/{cid}", headers=headers).status_code == 200
        listed = cid in [c["classroom_id"] for c in self.client.get(URL, headers=headers).get_json()["classrooms"]]
        self.assertEqual(detail, listed, f"รายการกับหน้ารายละเอียดต้องตรงกัน ({key})")
        return detail

    def selected_course(self, title):
        return self.create(title, {"mode": "selected", "schools": [
            {"school_id": self.sid("A"), "grades": ["ม.4", "ม.5", "ม.6"]},
            {"school_id": self.sid("B"), "grades": None},
        ]})

    # ---------------------------------------------------------------
    def test_tc04_tc11_tc12_selected_schools_and_grades(self):
        cid = self.selected_course("tc04")
        self.assertTrue(self.sees("a_m4", cid))        # TC-11 A ม.4 เข้าได้
        self.assertTrue(self.sees("a_room_m5", cid))   # ชั้นปีจากห้องเรียน
        self.assertFalse(self.sees("a_m1", cid))       # TC-12 A ม.1 เข้าไม่ได้
        self.assertTrue(self.sees("b_m1", cid))        # B ทุกชั้นปี
        self.assertFalse(self.sees("c_m5", cid))       # C ไม่ได้รับสิทธิ์
        self.assertFalse(self.sees("none", cid))       # ไม่สังกัดโรงเรียน
        self.assertFalse(self.sees("guest", cid))      # Guest
        self.assertTrue(self.sees("owner", cid))       # เจ้าของคอร์ส
        self.assertTrue(self.sees("admin", cid))

    def test_tc09_unauthorised_student_cannot_join(self):
        cid = self.selected_course("tc09")
        self.assertEqual(self.client.post(f"{URL}/{cid}/join", headers=self.h["c_m5"]).status_code, 403)
        self.assertEqual(self.client.post(f"{URL}/{cid}/join", headers=self.h["a_m4"]).status_code, 201)

    def test_tc05_all_schools(self):
        cid = self.create("tc05", {"mode": "all"})
        for k in ("a_m1", "c_m5", "none", "guest"):
            self.assertTrue(self.sees(k, cid), k)

    def test_all_schools_with_grade_limit(self):
        cid = self.create("all-grades", {"mode": "all", "all_grades": ["ม.5"]})
        self.assertTrue(self.sees("c_m5", cid))
        self.assertFalse(self.sees("a_m4", cid))
        self.assertFalse(self.sees("guest", cid))

    def test_tc06_saved_access_is_returned_for_editing(self):
        cid = self.selected_course("tc06")
        data = self.client.get(f"{URL}/{cid}/school-access", headers=self.h["owner"]).get_json()
        self.assertEqual(data["mode"], "selected")
        got = {s["school_id"]: s["grades"] for s in data["schools"]}
        self.assertEqual(got, {self.sid("A"): ["ม.4", "ม.5", "ม.6"], self.sid("B"): None})

    def test_tc07_tc13_changing_one_school_keeps_others(self):
        cid = self.selected_course("tc13")
        before_b = CourseSchoolAccess.query.filter_by(school_id=self.schools["B"].school_id).filter(
            CourseSchoolAccess.course_id == db.session.get(__import__("app.models.classroom", fromlist=["Classroom"]).Classroom, __import__("uuid").UUID(cid)).classroom_id
        ).first().updated_at
        r = self.client.put(f"{URL}/{cid}/school-access", headers=self.h["owner"], json={"mode": "selected", "schools": [
            {"school_id": self.sid("A"), "grades": ["ม.1"]},
            {"school_id": self.sid("B"), "grades": None},
        ]})
        self.assertEqual(r.status_code, 200, r.get_json())
        db.session.expire_all()
        rows = {str(x.school_id): x for x in CourseSchoolAccess.query.all() if str(x.course_id) == cid}
        self.assertEqual(rows[self.sid("B")].updated_at, before_b)
        self.assertTrue(self.sees("a_m1", cid))
        self.assertFalse(self.sees("a_m4", cid))
        self.assertTrue(self.sees("b_m1", cid))
        # TC-07 เอาโรงเรียน A ออก โรงเรียน B ยังมีสิทธิ์
        self.client.put(f"{URL}/{cid}/school-access", headers=self.h["owner"], json={
            "mode": "selected", "schools": [{"school_id": self.sid("B")}]})
        self.assertFalse(self.sees("a_m1", cid))
        self.assertTrue(self.sees("b_m1", cid))

    def test_tc15_all_six_grades_saved_as_all(self):
        cid = self.create("tc15", {"mode": "selected", "schools": [
            {"school_id": self.sid("A"), "grades": ["ม.1", "ม.2", "ม.3", "ม.4", "ม.5", "ม.6"]}]})
        data = self.client.get(f"{URL}/{cid}/school-access", headers=self.h["owner"]).get_json()
        self.assertIsNone(data["schools"][0]["grades"])

    def test_tc16_tc17_tc18_tc20_overrides(self):
        cid = self.selected_course("tc16")
        # TC-16 เพิ่มรายคนจากโรงเรียนที่ไม่มีสิทธิ์
        r = self.client.post(f"{URL}/{cid}/overrides", headers=self.h["owner"],
                             json={"user_id": str(self.u["c_m5"].user_id), "type": "include"})
        self.assertEqual(r.status_code, 200, r.get_json())
        self.assertTrue(self.sees("c_m5", cid))
        self.assertEqual(self.client.post(f"{URL}/{cid}/join", headers=self.h["c_m5"]).status_code, 201)
        # TC-17 ยกเว้นคนที่ได้สิทธิ์จากโรงเรียน (ลงทะเบียนแล้วก็เข้าไม่ได้)
        self.client.post(f"{URL}/{cid}/join", headers=self.h["a_m4"])
        self.client.post(f"{URL}/{cid}/overrides", headers=self.h["owner"],
                         json={"email": "a_m4@p2.test", "type": "exclude"})
        self.assertFalse(self.sees("a_m4", cid))
        self.assertTrue(self.sees("a_room_m5", cid))  # คนอื่นในโรงเรียนเดียวกันยังเข้าได้
        # TC-18 คืนสิทธิ์
        r = self.client.delete(f"{URL}/{cid}/overrides/{self.u['a_m4'].user_id}", headers=self.h["owner"])
        self.assertEqual(r.status_code, 200)
        self.assertTrue(self.sees("a_m4", cid))
        # TC-20 ยกเลิกสิทธิ์โรงเรียนทั้งหมด คนที่เพิ่มรายคนยังเข้าได้
        self.client.put(f"{URL}/{cid}/school-access", headers=self.h["owner"], json={
            "mode": "selected", "schools": [{"school_id": self.sid("D")}]})
        self.assertTrue(self.sees("c_m5", cid))
        self.assertFalse(self.sees("b_m1", cid))

    def test_tc19_instructor_override_needs_instructor_account(self):
        cid = self.selected_course("tc19")
        bad = self.client.post(f"{URL}/{cid}/overrides", headers=self.h["owner"],
                               json={"user_id": str(self.u["a_m1"].user_id), "type": "include", "course_role": "instructor"})
        self.assertEqual(bad.status_code, 400)
        ok = self.client.post(f"{URL}/{cid}/overrides", headers=self.h["owner"],
                              json={"user_id": str(self.u["other_inst"].user_id), "type": "include", "course_role": "instructor"})
        self.assertEqual(ok.status_code, 200)

    def test_learners_summary(self):
        cid = self.selected_course("learners")
        self.client.post(f"{URL}/{cid}/overrides", headers=self.h["owner"],
                         json={"user_id": str(self.u["c_m5"].user_id), "type": "include"})
        self.client.post(f"{URL}/{cid}/overrides", headers=self.h["owner"],
                         json={"user_id": str(self.u["b_m1"].user_id), "type": "exclude"})
        data = self.client.get(f"{URL}/{cid}/learners", headers=self.h["owner"]).get_json()
        src = {r["name"]: r["source"] for r in data["learners"]}
        self.assertEqual(src["a_m4"], "rule")
        self.assertEqual(src["a_room_m5"], "rule")
        self.assertEqual(src["c_m5"], "manual")
        self.assertEqual(src["b_m1"], "excluded")
        self.assertNotIn("a_m1", src)
        self.assertEqual(data["summary"]["excluded"], 1)

    def test_validation_and_permissions(self):
        cid = self.selected_course("validation")
        r = self.client.put(f"{URL}/{cid}/school-access", headers=self.h["owner"], json={"mode": "selected", "schools": []})
        self.assertEqual(r.status_code, 400)
        r = self.client.put(f"{URL}/{cid}/school-access", headers=self.h["other_inst"], json={"mode": "all"})
        self.assertEqual(r.status_code, 403)
        r = self.client.get(f"{URL}/{cid}/learners", headers=self.h["a_m4"])
        self.assertEqual(r.status_code, 403)
        r = self.client.post(URL, headers=self.h["owner"], json={"title": "bad", "school_access": {"mode": "selected"}})
        self.assertEqual(r.status_code, 400)
        opts = self.client.get(f"{URL}/school-access/options", headers=self.h["owner"]).get_json()
        self.assertIn("ม.4", opts["grades"])
        self.assertEqual(len(opts["schools"]), 4)


if __name__ == "__main__":
    unittest.main()
