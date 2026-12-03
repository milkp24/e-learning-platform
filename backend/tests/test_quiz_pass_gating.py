"""
test_quiz_pass_gating.py
ล็อกบทถัดไปจนกว่าจะสอบแบบทดสอบท้ายบทผ่าน (courses.require_quiz_pass) และผู้สอนปลดล็อกให้รายคน:
- เรียนจบบทแล้วแต่ยังไม่สอบ / สอบไม่ผ่าน -> บทถัดไปล็อก (PREVIOUS_QUIZ_NOT_PASSED)
- สอบผ่าน (ครั้งไหนก็ได้) -> ปลดล็อก
- คอร์สที่ปิด require_quiz_pass -> ไม่ต้องสอบผ่าน
- แบบทดสอบที่ยังไม่มีคำถาม -> ไม่นับเป็นเงื่อนไข
- ผู้สอนปลดล็อกให้รายคน / ยกเลิก ผ่าน API และบันทึก Audit Log
"""
import uuid
import unittest
from datetime import datetime, timezone

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.role import Role
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.progress import LessonProgress, LessonQuizWaiver, LearningActivity
from app.models.quiz import Quiz, Question, QuizQuestion, QuizAttempt, QuizResult
from app.models.admin import AuditLog
from app.services.lesson_service import LessonService


class TestQuizPassGating(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        cls.client = cls.app.test_client()
        run = uuid.uuid4().hex[:8]

        student_role = Role.query.filter_by(role_name="student").first()
        instructor_role = Role.query.filter_by(role_name="instructor").first()
        cls.instructor = User(email=f"inst_gate_{run}@test.com", status="active")
        cls.instructor.set_password("SecurePass123!")
        if instructor_role:
            cls.instructor.roles = [instructor_role]
        cls.student = User(email=f"std_gate_{run}@test.com", status="active")
        cls.student.set_password("SecurePass123!")
        if student_role:
            cls.student.roles = [student_role]
        db.session.add_all([cls.instructor, cls.student])
        db.session.flush()

        cls.course = Classroom(
            instructor_id=cls.instructor.user_id, title=f"Quiz gate {run}", status="active", require_quiz_pass=True
        )
        db.session.add(cls.course)
        db.session.flush()
        cid = cls.course.classroom_id
        cls.l1 = Lesson(classroom_id=cid, title="L1", sequence_no=1, status="published")
        cls.l2 = Lesson(classroom_id=cid, title="L2", sequence_no=2, status="published")
        cls.l3 = Lesson(classroom_id=cid, title="L3", sequence_no=3, status="published")
        db.session.add_all([cls.l1, cls.l2, cls.l3])
        db.session.flush()

        cls.quiz = Quiz(course_id=cid, lesson_id=cls.l1.lesson_id, title="Quiz L1")
        cls.empty_quiz = Quiz(course_id=cid, lesson_id=cls.l2.lesson_id, title="Empty quiz L2")
        cls.question = Question(question_text="Q?", question_type="multiple_choice")
        db.session.add_all([cls.quiz, cls.empty_quiz, cls.question])
        db.session.flush()
        db.session.add(QuizQuestion(quiz_id=cls.quiz.quiz_id, question_id=cls.question.question_id, order_no=1))
        db.session.add(ClassroomMember(classroom_id=cid, user_id=cls.student.user_id, status="enrolled"))
        db.session.commit()

        cls.inst_headers = {"Authorization": f"Bearer {create_access_token(identity=str(cls.instructor.user_id))}"}

    @classmethod
    def tearDownClass(cls):
        try:
            u_ids = [cls.student.user_id, cls.instructor.user_id]
            QuizResult.query.filter(QuizResult.user_id.in_(u_ids)).delete(synchronize_session=False)
            QuizAttempt.query.filter(QuizAttempt.user_id.in_(u_ids)).delete(synchronize_session=False)
            LessonQuizWaiver.query.filter(LessonQuizWaiver.user_id.in_(u_ids)).delete(synchronize_session=False)
            LessonProgress.query.filter(LessonProgress.user_id.in_(u_ids)).delete(synchronize_session=False)
            LearningActivity.query.filter(LearningActivity.user_id.in_(u_ids)).delete(synchronize_session=False)
            AuditLog.query.filter(AuditLog.user_id.in_(u_ids)).delete(synchronize_session=False)
            QuizQuestion.query.filter_by(quiz_id=cls.quiz.quiz_id).delete(synchronize_session=False)
            db.session.delete(db.session.get(Classroom, cls.course.classroom_id))
            db.session.flush()
            db.session.delete(db.session.get(Question, cls.question.question_id))
            User.query.filter(User.user_id.in_(u_ids)).delete(synchronize_session=False)
            db.session.commit()
        finally:
            db.session.remove()
            cls.ctx.pop()

    def setUp(self):
        uid = self.student.user_id
        QuizResult.query.filter_by(user_id=uid).delete(synchronize_session=False)
        QuizAttempt.query.filter_by(user_id=uid).delete(synchronize_session=False)
        LessonQuizWaiver.query.filter_by(user_id=uid).delete(synchronize_session=False)
        LessonProgress.query.filter_by(user_id=uid).delete(synchronize_session=False)
        self.course.require_quiz_pass = True
        db.session.add(LessonProgress(user_id=uid, lesson_id=self.l1.lesson_id, status="completed"))
        db.session.commit()

    def _submit_result(self, passed: bool):
        attempt = QuizAttempt(quiz_id=self.quiz.quiz_id, user_id=self.student.user_id, status="completed",
                              submitted_at=datetime.now(timezone.utc))
        db.session.add(attempt)
        db.session.flush()
        db.session.add(QuizResult(attempt_id=attempt.attempt_id, user_id=self.student.user_id, score=1 if passed else 0,
                                  total_score=1, percentage=100 if passed else 0, is_passed=passed))
        db.session.commit()

    def _l2_state(self):
        return LessonService.is_lesson_unlocked_for_user(self.l2, self.student)

    def test_locked_until_quiz_passed(self):
        self.assertEqual(self._l2_state(), (False, "PREVIOUS_QUIZ_NOT_PASSED"))
        data = LessonService.list_lessons(str(self.course.classroom_id), self.student)
        l2 = next(l for l in data["lessons"] if l["lesson_id"] == str(self.l2.lesson_id))
        self.assertTrue(l2["is_locked"])
        self.assertEqual(l2["lock_detail"]["lesson_title"], "L1")
        self.assertEqual([q["title"] for q in l2["lock_detail"]["quizzes"]], ["Quiz L1"])

    def test_failed_quiz_keeps_lock_then_pass_unlocks(self):
        self._submit_result(passed=False)
        self.assertEqual(self._l2_state(), (False, "PREVIOUS_QUIZ_NOT_PASSED"))
        self._submit_result(passed=True)
        self.assertEqual(self._l2_state(), (True, None))

    def test_still_needs_lesson_completion(self):
        LessonProgress.query.filter_by(user_id=self.student.user_id).delete(synchronize_session=False)
        db.session.commit()
        self._submit_result(passed=True)
        self.assertEqual(self._l2_state(), (False, "PREVIOUS_LESSON_INCOMPLETE"))

    def test_course_setting_off_does_not_gate(self):
        self.course.require_quiz_pass = False
        db.session.commit()
        self.assertEqual(self._l2_state(), (True, None))

    def test_quiz_without_questions_does_not_gate(self):
        self._submit_result(passed=True)
        db.session.add(LessonProgress(user_id=self.student.user_id, lesson_id=self.l2.lesson_id, status="completed"))
        db.session.commit()
        self.assertEqual(LessonService.is_lesson_unlocked_for_user(self.l3, self.student), (True, None))

    def test_progress_reports_quiz_gate(self):
        progress = LessonService.build_lesson_progress(self.l1, self.student)
        self.assertTrue(progress["quiz_gate"]["required"])
        self.assertFalse(progress["quiz_gate"]["satisfied"])
        self.assertIsNone(LessonService.build_lesson_progress(self.l3, self.student)["quiz_gate"])

    def test_instructor_waiver_grant_and_revoke(self):
        base = f"/api/v1/classrooms/{self.course.classroom_id}/learners/{self.student.user_id}"
        res = self.client.post(f"{base}/quiz-waivers", json={"lesson_id": str(self.l1.lesson_id), "reason": "สอบครบแล้ว"},
                               headers=self.inst_headers)
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertEqual(self._l2_state(), (True, None))
        self.assertIsNotNone(AuditLog.query.filter_by(user_id=self.instructor.user_id, action="LESSON_QUIZ_WAIVED").first())

        detail = self.client.get(f"{base}/progress", headers=self.inst_headers).get_json()
        row = next(r for r in detail["lessons"] if r["lesson_id"] == str(self.l1.lesson_id))
        self.assertTrue(row["quiz_gate"]["waived"])
        self.assertEqual(row["quiz_gate"]["waiver"]["reason"], "สอบครบแล้ว")

        res = self.client.delete(f"{base}/quiz-waivers/{self.l1.lesson_id}", headers=self.inst_headers)
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertEqual(self._l2_state(), (False, "PREVIOUS_QUIZ_NOT_PASSED"))

    def test_waiver_rejected_for_lesson_without_quiz(self):
        base = f"/api/v1/classrooms/{self.course.classroom_id}/learners/{self.student.user_id}"
        res = self.client.post(f"{base}/quiz-waivers", json={"lesson_id": str(self.l3.lesson_id)}, headers=self.inst_headers)
        self.assertEqual(res.status_code, 400)

    def test_student_cannot_grant_waiver(self):
        headers = {"Authorization": f"Bearer {create_access_token(identity=str(self.student.user_id))}"}
        base = f"/api/v1/classrooms/{self.course.classroom_id}/learners/{self.student.user_id}"
        res = self.client.post(f"{base}/quiz-waivers", json={"lesson_id": str(self.l1.lesson_id)}, headers=headers)
        self.assertEqual(res.status_code, 403)


if __name__ == "__main__":
    unittest.main()
