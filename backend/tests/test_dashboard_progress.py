# =====================================================================
# test_dashboard_progress.py
# แดชบอร์ดผู้เรียน (/student/dashboard): % ความก้าวหน้าของคอร์ส
#   1. คำนวณจากบทที่เรียนจบจริง ไม่ค้างที่ค่าตอนสอบผ่านครั้งล่าสุด
#   2. ไม่นับบทฉบับร่าง (ทั้งแดชบอร์ดและตอนสอบผ่าน)
#   3. ไม่แสดงคอร์ส archived และการลงทะเบียนที่ยกเลิกแล้ว
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.progress import LearningProgress, LessonProgress

API = "/api/v1"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-dashboard-progress-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestDashboardProgress(unittest.TestCase):
    def setUp(self):
        self.app = create_app(SQLiteConfig)
        self.c = self.app.test_client()
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@dash.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        self.owner = user("owner", "instructor")
        self.student = user("student", "student")
        db.session.flush()

        def course(title, status="active"):
            c = Classroom(instructor_id=self.owner.user_id, title=title, status=status)
            db.session.add(c)
            db.session.flush()
            return c

        self.course = course("คอร์สหลัก")
        # 2 บทที่ผู้เรียนเห็น + 1 บทฉบับร่าง (เหมือนบทค้างใน IoT 101 หลัง cleanup-demo-data)
        self.l1 = Lesson(classroom_id=self.course.classroom_id, title="บท 1", sequence_no=1, status="published")
        self.l2 = Lesson(classroom_id=self.course.classroom_id, title="บท 2", sequence_no=2, status="published")
        self.l_draft = Lesson(classroom_id=self.course.classroom_id, title="บทค้าง", sequence_no=3, status="draft")
        db.session.add_all([self.l1, self.l2, self.l_draft])

        self.archived = course("คอร์สทดสอบที่เก็บแล้ว", status="archived")
        self.cancelled = course("คอร์สที่ยกเลิกลงทะเบียน")
        db.session.add_all([
            ClassroomMember(classroom_id=self.course.classroom_id, user_id=self.student.user_id, status="enrolled"),
            ClassroomMember(classroom_id=self.archived.classroom_id, user_id=self.student.user_id, status="enrolled"),
            ClassroomMember(classroom_id=self.cancelled.classroom_id, user_id=self.student.user_id, status="cancelled"),
        ])
        db.session.commit()

        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        self.h_owner, self.h_student = tok(self.owner), tok(self.student)

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        self.ctx.pop()

    # ------------------------------------------------------------------
    def dashboard(self):
        res = self.c.get(f"{API}/student/dashboard", headers=self.h_student)
        self.assertEqual(res.status_code, 200)
        return res.get_json()

    def main_course(self, data):
        rows = [c for c in data["enrolledCourses"] if c["id"] == str(self.course.classroom_id)]
        self.assertEqual(len(rows), 1)
        return rows[0]

    def complete(self, lesson):
        db.session.add(LessonProgress(user_id=self.student.user_id, lesson_id=lesson.lesson_id, status="completed"))
        db.session.commit()

    def pass_quiz_for(self, lesson):
        quiz = self.c.post(f"{API}/quizzes", headers=self.h_owner, json={
            "title": f"สอบ {lesson.title}", "course_id": str(self.course.classroom_id),
            "lesson_id": str(lesson.lesson_id)}).get_json()["quiz"]
        q = self.c.post(f"{API}/quizzes/{quiz['quiz_id']}/questions", headers=self.h_owner, json={
            "question_text": "1+1", "question_type": "short_answer", "options": ["2"]}).get_json()["question"]
        att = self.c.post(f"{API}/quizzes/{quiz['quiz_id']}/attempts", headers=self.h_student).get_json()["attempt"]
        res = self.c.post(f"{API}/quizzes/{quiz['quiz_id']}/submit", headers=self.h_student, json={
            "attempt_id": att["attempt_id"], "answers": [{"question_id": q["question_id"], "text_answer": "2"}]})
        self.assertEqual(res.status_code, 200, res.get_json())

    # ------------------------------------------------------------------
    def test_draft_lessons_not_counted(self):
        self.complete(self.l1)
        self.assertEqual(self.main_course(self.dashboard())["progress_percent"], 50.0)
        self.complete(self.l2)
        row = self.main_course(self.dashboard())
        self.assertEqual(row["progress_percent"], 100.0)
        self.assertEqual(row["course_status"], "completed")

    def test_progress_not_stuck_after_quiz_pass(self):
        """สอบผ่านตอนเรียนจบ 1 บท แล้วกด "เรียนจบแล้ว" บทที่ 2 → แดชบอร์ดต้องขึ้น 100%"""
        self.complete(self.l1)
        self.pass_quiz_for(self.l1)
        self.assertEqual(self.main_course(self.dashboard())["progress_percent"], 50.0)
        self.complete(self.l2)
        self.assertEqual(self.main_course(self.dashboard())["progress_percent"], 100.0)

    def test_quiz_pass_progress_excludes_draft_lessons(self):
        """ค่าที่บันทึกตอนสอบผ่าน (LearningProgress) ต้องไม่นับบทฉบับร่าง"""
        self.complete(self.l1)
        self.complete(self.l2)
        self.pass_quiz_for(self.l2)
        lp = LearningProgress.query.filter_by(user_id=self.student.user_id, course_id=self.course.classroom_id).first()
        self.assertIsNotNone(lp)
        self.assertEqual(float(lp.progress_percent), 100.0)
        self.assertEqual(lp.status, "completed")

    def test_cancelled_hidden_archived_still_shown(self):
        """ยกเลิกลงทะเบียนแล้วไม่แสดง ส่วนคอร์สเก็บถาวรยังแสดง (ผู้เรียนเดิมเรียนต่อได้
        ตรงกับหน้า "คอร์สเรียนของฉัน") พร้อม is_archived ไว้ติดป้าย"""
        data = self.dashboard()
        by_id = {c["id"]: c for c in data["enrolledCourses"]}
        self.assertEqual(set(by_id), {str(self.course.classroom_id), str(self.archived.classroom_id)})
        self.assertNotIn(str(self.cancelled.classroom_id), by_id)
        self.assertTrue(by_id[str(self.archived.classroom_id)]["is_archived"])
        self.assertFalse(by_id[str(self.course.classroom_id)]["is_archived"])
        self.assertEqual(data["coursesCount"], 2)
        # % รวมคิดจากคอร์สที่แสดง (คอร์สเก็บถาวรในเทสต์ไม่มีบท = 0%)
        self.complete(self.l1)
        self.assertEqual(self.dashboard()["overallProgress"], 25.0)


if __name__ == "__main__":
    unittest.main()
