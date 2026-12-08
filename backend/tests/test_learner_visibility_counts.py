# =====================================================================
# test_learner_visibility_counts.py
# สิ่งที่ผู้เรียนเห็นต้องไม่รวมของที่ยังไม่พร้อม
#   1. การ์ด/หน้าคอร์ส: lesson_count ไม่นับบทฉบับร่าง, member_count ไม่นับการลงทะเบียนที่ยกเลิก
#   2. รายการแบบทดสอบ: ซ่อนแบบทดสอบของบทฉบับร่าง และแบบทดสอบที่ยังไม่มีคำถาม (ผู้สอนยังเห็นครบ)
#   3. รายการแบบทดสอบรวม (/quizzes): ไม่รวมคอร์สที่ยกเลิกลงทะเบียนแล้ว
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson, ClassroomMember

API = "/api/v1"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-learner-visibility-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestLearnerVisibilityCounts(unittest.TestCase):
    def setUp(self):
        self.app = create_app(SQLiteConfig)
        self.c = self.app.test_client()
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@vis.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        self.owner = user("owner", "instructor")
        self.student = user("student", "student")
        self.leaver = user("leaver", "student")
        db.session.flush()

        self.course = Classroom(instructor_id=self.owner.user_id, title="คอร์สหลัก", status="active")
        self.left_course = Classroom(instructor_id=self.owner.user_id, title="คอร์สที่ออกแล้ว", status="active")
        db.session.add_all([self.course, self.left_course])
        db.session.flush()
        self.l1 = Lesson(classroom_id=self.course.classroom_id, title="บท 1", sequence_no=1, status="published")
        self.l2 = Lesson(classroom_id=self.course.classroom_id, title="บท 2", sequence_no=2, status="published")
        self.l_draft = Lesson(classroom_id=self.course.classroom_id, title="บทค้าง", sequence_no=3, status="draft")
        self.l_left = Lesson(classroom_id=self.left_course.classroom_id, title="บท A", sequence_no=1, status="published")
        db.session.add_all([self.l1, self.l2, self.l_draft, self.l_left])
        db.session.add_all([
            ClassroomMember(classroom_id=self.course.classroom_id, user_id=self.student.user_id, status="enrolled"),
            ClassroomMember(classroom_id=self.course.classroom_id, user_id=self.leaver.user_id, status="cancelled"),
            ClassroomMember(classroom_id=self.left_course.classroom_id, user_id=self.student.user_id, status="cancelled"),
        ])
        db.session.commit()

        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        self.h_owner, self.h_student = tok(self.owner), tok(self.student)

        self.q_ready = self.make_quiz(self.course, self.l1, "พร้อมสอบ", with_question=True)
        self.q_empty = self.make_quiz(self.course, self.l2, "ยังไม่มีคำถาม", with_question=False)
        self.q_draft = self.make_quiz(self.course, self.l_draft, "ของบทฉบับร่าง", with_question=True)
        self.q_left = self.make_quiz(self.left_course, self.l_left, "คอร์สที่ออกแล้ว", with_question=True)

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    def make_quiz(self, course, lesson, title, with_question):
        res = self.c.post(f"{API}/quizzes", headers=self.h_owner, json={
            "title": title, "course_id": str(course.classroom_id), "lesson_id": str(lesson.lesson_id)})
        self.assertIn(res.status_code, (200, 201), res.get_json())
        quiz_id = res.get_json()["quiz"]["quiz_id"]
        if with_question:
            res = self.c.post(f"{API}/quizzes/{quiz_id}/questions", headers=self.h_owner, json={
                "question_text": "1+1", "question_type": "short_answer", "options": ["2"]})
            self.assertIn(res.status_code, (200, 201), res.get_json())
        return quiz_id

    def titles(self, url, headers):
        res = self.c.get(url, headers=headers)
        self.assertEqual(res.status_code, 200, res.get_json())
        return sorted(q["title"] for q in res.get_json()["quizzes"])

    # ------------------------------------------------------------------
    def test_course_counts_exclude_draft_lessons_and_cancelled_members(self):
        for headers in ({}, self.h_student):
            res = self.c.get(f"{API}/classrooms/{self.course.classroom_id}", headers=headers)
            self.assertEqual(res.status_code, 200, res.get_json())
            body = res.get_json()
            course = body.get("classroom") or body.get("course") or body
            self.assertEqual(course["lesson_count"], 2)
            self.assertEqual(course["member_count"], 1)

    def test_members_list_count_matches_course(self):
        res = self.c.get(f"{API}/classrooms/{self.course.classroom_id}/members", headers=self.h_owner)
        self.assertEqual(res.status_code, 200, res.get_json())
        body = res.get_json()
        self.assertEqual(body["member_count"], 1)
        self.assertEqual(len(body["members"]), 2)  # ผู้สอนยังเห็นรายการที่ยกเลิกพร้อมสถานะ

    def test_course_quiz_list_hides_unready_quizzes_from_learner(self):
        url = f"{API}/classrooms/{self.course.classroom_id}/quizzes"
        self.assertEqual(self.titles(url, self.h_student), ["พร้อมสอบ"])
        self.assertEqual(self.titles(url, self.h_owner), sorted(["พร้อมสอบ", "ยังไม่มีคำถาม", "ของบทฉบับร่าง"]))

    def test_all_quizzes_list_for_learner(self):
        self.assertEqual(self.titles(f"{API}/quizzes", self.h_student), ["พร้อมสอบ"])
        self.assertEqual(self.titles(f"{API}/quizzes?course_id={self.course.classroom_id}", self.h_student), ["พร้อมสอบ"])
        self.assertEqual(
            self.titles(f"{API}/quizzes", self.h_owner),
            sorted(["พร้อมสอบ", "ยังไม่มีคำถาม", "ของบทฉบับร่าง", "คอร์สที่ออกแล้ว"]),
        )


if __name__ == "__main__":
    unittest.main()
