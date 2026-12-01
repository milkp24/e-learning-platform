# =====================================================================
# test_phase2_gradebook.py
# Phase 2 ข้อ 18–19 (UAT-039, UAT-040): ความก้าวหน้าและตารางคะแนนผู้เรียน
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import unittest
from datetime import datetime, timezone

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.progress import LessonProgress
from app.models.exercise import Exercise, ExerciseAttempt

API = "/api/v1"


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-phase2-gradebook-0123456789"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestGradebook(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.c = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role):
            u = User(email=f"{key}@gb.test", status="active")
            u.set_password("Password123")
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=key))
            return u

        cls.owner, cls.other, cls.admin = user("owner", "instructor"), user("other", "instructor"), user("admin", "admin")
        cls.s1, cls.s2 = user("ann", "student"), user("ben", "student")
        db.session.flush()
        cls.course = Classroom(instructor_id=cls.owner.user_id, title="คอร์สคะแนน", status="active")
        db.session.add(cls.course)
        db.session.flush()
        cls.l1 = Lesson(classroom_id=cls.course.classroom_id, title="บท 1", sequence_no=1, status="published")
        cls.l2 = Lesson(classroom_id=cls.course.classroom_id, title="บท 2", sequence_no=2, status="published")
        db.session.add_all([cls.l1, cls.l2])
        for s in (cls.s1, cls.s2):
            db.session.add(ClassroomMember(classroom_id=cls.course.classroom_id, user_id=s.user_id, status="enrolled"))
        db.session.flush()
        db.session.add(LessonProgress(user_id=cls.s1.user_id, lesson_id=cls.l1.lesson_id, status="completed"))
        cls.ex = Exercise(lesson_id=cls.l1.lesson_id, title="ฝึกบท 1", status="published", total_score=50)
        db.session.add(cls.ex)
        db.session.flush()
        now = datetime.now(timezone.utc)
        db.session.add_all([
            ExerciseAttempt(exercise_id=cls.ex.exercise_id, user_id=cls.s1.user_id, score=20, status="completed", started_at=now, submitted_at=now),
            ExerciseAttempt(exercise_id=cls.ex.exercise_id, user_id=cls.s1.user_id, score=45, status="completed", started_at=now, submitted_at=now),
        ])
        db.session.commit()

        tok = lambda u: {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        cls.h_owner, cls.h_other, cls.h_admin, cls.h_s1 = tok(cls.owner), tok(cls.other), tok(cls.admin), tok(cls.s1)
        cls.cid = str(cls.course.classroom_id)

        # แบบทดสอบผ่าน API จริง: ann ทำได้ 100%
        quiz = cls.c.post(f"{API}/quizzes", headers=cls.h_owner, json={"title": "สอบบท 1", "course_id": cls.cid,
                                                                       "lesson_id": str(cls.l1.lesson_id)}).get_json()["quiz"]
        q = cls.c.post(f"{API}/quizzes/{quiz['quiz_id']}/questions", headers=cls.h_owner, json={
            "question_text": "1+1", "question_type": "short_answer", "options": ["2"]}).get_json()["question"]
        att = cls.c.post(f"{API}/quizzes/{quiz['quiz_id']}/attempts", headers=cls.h_s1).get_json()["attempt"]
        cls.c.post(f"{API}/quizzes/{quiz['quiz_id']}/submit", headers=cls.h_s1, json={
            "attempt_id": att["attempt_id"], "answers": [{"question_id": q["question_id"], "text_answer": "2"}]})
        cls.quiz_id = quiz["quiz_id"]

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()

    def test_01_permissions(self):
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/gradebook", headers=self.h_owner).status_code, 200)
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/gradebook", headers=self.h_admin).status_code, 200)
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/gradebook", headers=self.h_other).status_code, 403)
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/gradebook", headers=self.h_s1).status_code, 403)
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/gradebook").status_code, 401)
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/learners/{self.s1.user_id}/progress", headers=self.h_other).status_code, 403)

    def test_02_gradebook_values(self):
        data = self.c.get(f"{API}/classrooms/{self.cid}/gradebook", headers=self.h_owner).get_json()
        self.assertEqual(data["lessons_total"], 2)
        rows = {r["name"]: r for r in data["learners"]}
        self.assertEqual(set(rows), {"ann", "ben"})
        ann, ben = rows["ann"], rows["ben"]
        self.assertEqual(ann["lessons_completed"], 1)
        self.assertEqual(ann["progress_percent"], 50.0)
        self.assertEqual(ann["quizzes"][self.quiz_id]["best_percentage"], 100.0)
        self.assertTrue(ann["quizzes"][self.quiz_id]["is_passed"])
        ex = ann["exercises"][str(self.ex.exercise_id)]
        self.assertEqual(ex["attempts"], 2)
        self.assertEqual(ex["best_percentage"], 90.0)  # 45/50
        self.assertIsNotNone(ann["last_activity_at"])
        self.assertEqual(ben["progress_percent"], 0.0)
        self.assertIsNone(ben["quizzes"][self.quiz_id])

    def test_03_learner_detail(self):
        data = self.c.get(f"{API}/classrooms/{self.cid}/learners/{self.s1.user_id}/progress", headers=self.h_owner).get_json()
        self.assertEqual([l["status"] for l in data["lessons"]], ["completed", "not_started"])
        self.assertEqual(len(data["quizzes"][0]["attempts"]), 1)
        self.assertEqual(data["quizzes"][0]["attempts"][0]["percentage"], 100.0)
        self.assertEqual([a["percentage"] for a in data["exercises"][0]["attempts"]], [40.0, 90.0])

    def test_04_learner_not_in_course(self):
        res = self.c.get(f"{API}/classrooms/{self.cid}/learners/{self.other.user_id}/progress", headers=self.h_owner)
        self.assertEqual(res.status_code, 404)
        res = self.c.get(f"{API}/classrooms/{self.cid}/learners/not-a-uuid/progress", headers=self.h_owner)
        self.assertEqual(res.status_code, 400)

    def test_05_csv_export(self):
        res = self.c.get(f"{API}/classrooms/{self.cid}/gradebook/export", headers=self.h_owner)
        self.assertEqual(res.status_code, 200)
        self.assertIn("text/csv", res.content_type)
        text = res.get_data(as_text=True)
        self.assertTrue(text.startswith("﻿"))
        self.assertIn("แบบทดสอบ: สอบบท 1 (%)", text)
        self.assertIn("ann@gb.test", text)
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/gradebook/export", headers=self.h_other).status_code, 403)

    def test_06_my_results(self):
        """เมนู "ผลการเรียนของฉัน": เห็นเฉพาะผลของตัวเอง"""
        data = self.c.get(f"{API}/users/me/results", headers=self.h_s1).get_json()
        self.assertEqual(data["summary"]["quizzes_taken"], 1)
        self.assertEqual(data["summary"]["quizzes_passed"], 1)
        self.assertEqual(data["quizzes"][0]["best_percentage"], 100.0)
        self.assertEqual(data["quizzes"][0]["course_title"], "คอร์สคะแนน")
        self.assertEqual(data["exercises"][0]["attempts"], 2)
        self.assertEqual(data["exercises"][0]["best_percentage"], 90.0)
        ben = self.c.get(f"{API}/users/me/results", headers={"Authorization": f"Bearer {create_access_token(identity=str(self.s2.user_id))}"}).get_json()
        self.assertEqual((ben["quizzes"], ben["exercises"]), ([], []))
        self.assertEqual(self.c.get(f"{API}/users/me/results").status_code, 401)


if __name__ == "__main__":
    unittest.main()
