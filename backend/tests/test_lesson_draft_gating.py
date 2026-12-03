"""
test_lesson_draft_gating.py
บทเรียนฉบับร่าง (status = "draft") กับการล็อกบทตามลำดับ:
- ผู้เรียนไม่เห็นบทฉบับร่างในรายการบทเรียน และเปิดตรง ๆ ไม่ได้ (404)
- บทฉบับร่างไม่นับในลำดับ: บทหลังร่างปลดล็อกเมื่อบทก่อนหน้าที่เผยแพร่แล้วจบครบ
- ผู้สอนเจ้าของคอร์สยังเห็นและเปิดบทฉบับร่างได้
- กด "เรียนจบแล้ว" แล้ว next_lesson_id ข้ามบทฉบับร่าง
"""
import uuid
import unittest

from app import create_app
from app.extensions import db
from app.models.user import User
from app.models.role import Role
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.progress import LessonProgress, LearningActivity
from app.services.lesson_service import LessonService, LessonServiceError


class TestLessonDraftGating(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        run = uuid.uuid4().hex[:8]

        student_role = Role.query.filter_by(role_name="student").first()
        instructor_role = Role.query.filter_by(role_name="instructor").first()

        cls.instructor = User(email=f"inst_draft_{run}@test.com", status="active")
        cls.instructor.set_password("SecurePass123!")
        if instructor_role:
            cls.instructor.roles = [instructor_role]
        cls.student = User(email=f"std_draft_{run}@test.com", status="active")
        cls.student.set_password("SecurePass123!")
        if student_role:
            cls.student.roles = [student_role]
        db.session.add_all([cls.instructor, cls.student])
        db.session.flush()

        cls.course = Classroom(
            instructor_id=cls.instructor.user_id,
            title=f"Draft gating {run}",
            status="active",
        )
        db.session.add(cls.course)
        db.session.flush()

        # ลำดับ: บท 1 (เผยแพร่) -> บท 2 (ฉบับร่าง) -> บท 3 (เผยแพร่)
        cls.l1 = Lesson(classroom_id=cls.course.classroom_id, title="L1", sequence_no=1, status="published")
        cls.l2 = Lesson(classroom_id=cls.course.classroom_id, title="L2 draft", sequence_no=2, status="draft")
        cls.l3 = Lesson(classroom_id=cls.course.classroom_id, title="L3", sequence_no=3, status="published")
        db.session.add_all([cls.l1, cls.l2, cls.l3])
        db.session.add(ClassroomMember(
            classroom_id=cls.course.classroom_id, user_id=cls.student.user_id, status="enrolled"
        ))
        db.session.commit()

    @classmethod
    def tearDownClass(cls):
        try:
            u_ids = [cls.student.user_id, cls.instructor.user_id]
            LessonProgress.query.filter(LessonProgress.user_id.in_(u_ids)).delete(synchronize_session=False)
            LearningActivity.query.filter(LearningActivity.user_id.in_(u_ids)).delete(synchronize_session=False)
            db.session.delete(db.session.get(Classroom, cls.course.classroom_id))
            db.session.flush()
            User.query.filter(User.user_id.in_(u_ids)).delete(synchronize_session=False)
            db.session.commit()
        finally:
            db.session.remove()
            cls.ctx.pop()

    def _set_l1_completed(self, completed: bool):
        LessonProgress.query.filter_by(user_id=self.student.user_id).delete(synchronize_session=False)
        if completed:
            db.session.add(LessonProgress(user_id=self.student.user_id, lesson_id=self.l1.lesson_id, status="completed"))
        db.session.commit()

    def test_student_list_hides_draft(self):
        data = LessonService.list_lessons(str(self.course.classroom_id), self.student)
        ids = [l["lesson_id"] for l in data["lessons"]]
        self.assertNotIn(str(self.l2.lesson_id), ids)
        self.assertEqual(ids, [str(self.l1.lesson_id), str(self.l3.lesson_id)])

    def test_instructor_list_shows_draft(self):
        data = LessonService.list_lessons(str(self.course.classroom_id), self.instructor)
        ids = [l["lesson_id"] for l in data["lessons"]]
        self.assertIn(str(self.l2.lesson_id), ids)

    def test_student_cannot_open_draft(self):
        with self.assertRaises(LessonServiceError) as cm:
            LessonService.get_lesson(str(self.l2.lesson_id), self.student)
        self.assertEqual(cm.exception.status_code, 404)

    def test_instructor_can_open_draft(self):
        data = LessonService.get_lesson(str(self.l2.lesson_id), self.instructor)
        self.assertTrue(data["is_unlocked"])

    def test_lesson_after_draft_locked_until_previous_done(self):
        self._set_l1_completed(False)
        unlocked, reason = LessonService.is_lesson_unlocked_for_user(self.l3, self.student)
        self.assertFalse(unlocked)
        self.assertEqual(reason, "PREVIOUS_LESSON_INCOMPLETE")

    def test_draft_skipped_in_unlock_order(self):
        self._set_l1_completed(True)
        unlocked, _ = LessonService.is_lesson_unlocked_for_user(self.l3, self.student)
        self.assertTrue(unlocked)
        data = LessonService.list_lessons(str(self.course.classroom_id), self.student)
        l3 = next(l for l in data["lessons"] if l["lesson_id"] == str(self.l3.lesson_id))
        self.assertFalse(l3["is_locked"])

    def test_complete_next_lesson_skips_draft(self):
        self._set_l1_completed(False)
        result = LessonService.complete_lesson(str(self.l1.lesson_id), self.student)
        self.assertEqual(result["next_lesson_id"], str(self.l3.lesson_id))


if __name__ == "__main__":
    unittest.main()
