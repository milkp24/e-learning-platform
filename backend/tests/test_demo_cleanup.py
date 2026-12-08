"""คำสั่ง flask cleanup-demo-data: ซ่อนบทที่ค้างใน IoT 101 และเก็บคอร์สทดสอบ (ไม่ลบถาวร)"""
import unittest

from app import create_app
from app.extensions import db
from app.models.classroom import Classroom, Lesson
from app.models.role import Role, seed_default_roles
from app.models.user import User


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-demo-cleanup-0123456789abcdefgh"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestDemoCleanup(unittest.TestCase):
    def setUp(self):
        self.app = create_app(SQLiteConfig)
        self.ctx = self.app.app_context()
        self.ctx.push()
        db.create_all()
        seed_default_roles()
        from app.services.iot101_seed_service import seed_iot101_course
        self.iot_id = seed_iot101_course()["course_id"]
        iot = db.session.get(Classroom, __import__("uuid").UUID(self.iot_id))
        db.session.add(Lesson(classroom_id=iot.classroom_id, sequence_no=99, title="Chapter 0: ปัญหาของเมืองนาวา", status="published"))
        # บทซ้ำลำดับเดียวกับ Chapter 5 (ข้อมูลจริงเคยมี) ต้องถูกซ่อน และรัน seed ซ้ำต้องไม่ไปแก้บทนี้
        self.dup = Lesson(classroom_id=iot.classroom_id, sequence_no=5, title="บทเก่าที่ค้าง", status="published")
        db.session.add(self.dup)
        inst = User(email="i@t.test", status="active"); inst.set_password("Password123!")
        inst.roles = [Role.query.filter_by(role_name="instructor").first()]
        db.session.add(inst); db.session.flush()
        self.junk = Classroom(instructor_id=inst.user_id, title="testtttttt", status="active")
        self.empty = Classroom(instructor_id=inst.user_id, title="KLJLKFE", status="active")
        self.draft = Classroom(instructor_id=inst.user_id, title="คอร์สใหม่ของอาจารย์", status="draft")
        self.real = Classroom(instructor_id=inst.user_id, title="Fullstack Web Development", status="active")
        db.session.add_all([self.junk, self.empty, self.draft, self.real]); db.session.flush()
        db.session.add(Lesson(classroom_id=self.real.classroom_id, sequence_no=1, title="บทที่ 1"))
        db.session.commit()

    def tearDown(self):
        db.session.remove(); db.drop_all(); self.ctx.pop()

    def test_dry_run_changes_nothing_then_apply(self):
        runner = self.app.test_cli_runner()
        out = runner.invoke(args=["cleanup-demo-data"]).output
        self.assertIn("ปัญหาของเมืองนาวา", out)
        self.assertIn("testtttttt", out)
        self.assertIn("KLJLKFE", out)
        self.assertNotIn("Fullstack", out)
        self.assertNotIn("คอร์สใหม่ของอาจารย์", out)
        self.assertEqual(db.session.get(Classroom, self.junk.classroom_id).status, "active")

        runner.invoke(args=["cleanup-demo-data", "--apply"])
        db.session.expire_all()
        self.assertEqual(db.session.get(Classroom, self.junk.classroom_id).status, "archived")
        self.assertEqual(db.session.get(Classroom, self.empty.classroom_id).status, "archived")
        self.assertEqual(db.session.get(Classroom, self.real.classroom_id).status, "active")
        self.assertEqual(db.session.get(Classroom, self.draft.classroom_id).status, "draft")
        stray = Lesson.query.filter_by(sequence_no=99).first()
        self.assertEqual(stray.status, "draft")
        self.assertEqual(db.session.get(Lesson, self.dup.lesson_id).status, "draft")
        iot = db.session.get(Classroom, __import__("uuid").UUID(self.iot_id))
        self.assertEqual(iot.status, "active")
        active = [l for l in Lesson.query.filter_by(classroom_id=iot.classroom_id) if l.status != "draft"]
        self.assertEqual(sorted(l.sequence_no for l in active), list(range(8)))

    def test_reseed_does_not_rename_duplicate_lesson(self):
        from app.services.iot101_seed_service import seed_iot101_course
        seed_iot101_course()
        db.session.expire_all()
        self.assertEqual(db.session.get(Lesson, self.dup.lesson_id).title, "บทเก่าที่ค้าง")
        iot = db.session.get(Classroom, __import__("uuid").UUID(self.iot_id))
        self.assertEqual(iot.to_dict().get("instructor_name"), "ทีมผู้สอน IoT 101")


if __name__ == "__main__":
    unittest.main()
