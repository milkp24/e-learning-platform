# =====================================================================
# test_uat_phase2_api.py
# รัน UAT Phase 2 (UAT-001 ถึง UAT-048) ระดับ API ตามเอกสาร UAT
# - ทดสอบฟังก์ชันและสิทธิ์ตามบทบาท (Guest, Student, Instructor, Admin, Super Admin)
# - ทดสอบ เพิ่ม/อ่าน/แก้ไข/ลบ ของแต่ละคุณสมบัติ
# ชื่อเทสต์ขึ้นต้นด้วยรหัส UAT เพื่อรวมผลเป็นรายงานได้ (ดู docs/uat/phase2_uat_api_run.md)
# ส่วนที่ต้องดูด้วยตา (หน้าตา, การเล่นวิดีโอ) ยังต้องทดสอบผ่านหน้าเว็บ
# ใช้ SQLite in-memory จึงรันได้โดยไม่ต้องเปิด PostgreSQL
# =====================================================================
import io
import shutil
import struct
import tempfile
import unittest
import zlib

from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.progress import LessonProgress

API = "/api/v1"


def tiny_png() -> bytes:
    """PNG 1x1 จริง สำหรับทดสอบอัปโหลดรูป"""
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    raw = b"\x00\xff\x00\x00"
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


class SQLiteConfig:
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    JWT_SECRET_KEY = "test-secret-key-uat-phase2-api-0123456789abc"
    SECRET_KEY = "test-secret"
    RATELIMIT_ENABLED = False


class TestUATPhase2API(unittest.TestCase):
    PASSWORD = "Password123!"

    @classmethod
    def setUpClass(cls):
        cls.app = create_app(SQLiteConfig)
        cls.upload_dir = tempfile.mkdtemp()
        cls.app.config["UPLOAD_FOLDER"] = cls.upload_dir
        cls.c = cls.app.test_client()
        cls.ctx = cls.app.app_context()
        cls.ctx.push()
        db.create_all()
        seed_default_roles()

        def user(key, role, name=None):
            u = User(email=f"{key}@uat2.test", status="active")
            u.set_password(cls.PASSWORD)
            u.roles = [Role.query.filter_by(role_name=role).first()]
            db.session.add(u)
            db.session.flush()
            db.session.add(UserProfile(user_id=u.user_id, display_name=name or key))
            return u

        cls.u = {
            "superadmin": user("superadmin", "super_admin"),
            "admin": user("admin", "admin"),
            "inst": user("inst", "instructor", "อาจารย์สมชาย"),
            "inst2": user("inst2", "instructor"),
            "stu": user("stu", "student", "นักเรียนมานี"),
            "stu2": user("stu2", "student"),
        }
        db.session.flush()
        cls.course = Classroom(instructor_id=cls.u["inst"].user_id, title="คอร์ส UAT Phase 2", status="active")
        db.session.add(cls.course)
        db.session.flush()
        cls.l1 = Lesson(classroom_id=cls.course.classroom_id, title="บทที่ 1 เซนเซอร์", sequence_no=1, status="published")
        cls.l2 = Lesson(classroom_id=cls.course.classroom_id, title="บทที่ 2 MQTT", sequence_no=2, status="published")
        db.session.add_all([cls.l1, cls.l2])
        for k in ("stu", "stu2"):
            db.session.add(ClassroomMember(classroom_id=cls.course.classroom_id, user_id=cls.u[k].user_id, status="enrolled"))
        db.session.commit()
        cls.cid = str(cls.course.classroom_id)
        cls.h = {k: {"Authorization": f"Bearer {create_access_token(identity=str(v.user_id))}"} for k, v in cls.u.items()}
        cls.s = {}  # state ที่ส่งต่อระหว่างเทสต์

    @classmethod
    def tearDownClass(cls):
        db.session.remove()
        db.drop_all()
        cls.ctx.pop()
        shutil.rmtree(cls.upload_dir, ignore_errors=True)

    # ------------------------------------------------------------------
    def ok(self, res, codes=(200, 201)):
        self.assertIn(res.status_code, codes, res.get_json())
        return res.get_json()

    def upload_png(self, who="inst"):
        res = self.c.post(f"{API}/media/images", headers=self.h[who], content_type="multipart/form-data",
                          data={"file": (io.BytesIO(tiny_png()), "sensor.png")})
        return self.ok(res)["relative_url"]

    # ================= แบบฝึกหัด UAT-001 ถึง 010 =================
    def test_uat_001_create_exercise(self):
        """UAT-001 สร้างแบบฝึกหัด: อาจารย์เจ้าของคอร์สสร้างได้, อาจารย์อื่นและผู้เรียนสร้างไม่ได้"""
        body = {"lesson_id": str(self.l1.lesson_id), "title": "แบบฝึกหัดเซนเซอร์", "instructions": "อ่านค่าเซนเซอร์",
                "status": "published", "total_score": 100, "time_limit": 10, "max_attempts": 3}
        ex = self.ok(self.c.post(f"{API}/exercises", json=body, headers=self.h["inst"]))
        ex = ex.get("exercise", ex)
        self.__class__.s["ex"] = ex["exercise_id"]
        self.assertEqual(self.c.post(f"{API}/exercises", json=body, headers=self.h["inst2"]).status_code, 403)
        self.assertIn(self.c.post(f"{API}/exercises", json=body, headers=self.h["stu"]).status_code, (401, 403))
        self.assertEqual(self.c.post(f"{API}/exercises", json={**body, "title": ""}, headers=self.h["inst"]).status_code, 400)

    def test_uat_002_edit_exercise(self):
        """UAT-002 แก้ไขแบบฝึกหัด: เจ้าของแก้ได้ อาจารย์อื่นแก้ไม่ได้"""
        ex = self.s["ex"]
        self.ok(self.c.put(f"{API}/exercises/{ex}", json={"title": "แบบฝึกหัดเซนเซอร์ (แก้ไข)"}, headers=self.h["inst"]))
        self.assertEqual(self.c.put(f"{API}/exercises/{ex}", json={"title": "x"}, headers=self.h["inst2"]).status_code, 403)

    def test_uat_003_add_question(self):
        """UAT-003 เพิ่มคำถาม (กิจกรรมเติมโค้ด)"""
        act = self.ok(self.c.post(f"{API}/exercises/{self.s['ex']}/activities", headers=self.h["inst"], json={
            "type": "fill_code", "title": "เติมคำสั่งอ่านค่า", "score": 60,
            "code_template": "value = sensor.____()", "correct_answer": ["read"], "explanation": "ใช้ read()"}))
        self.__class__.s["act_fill"] = act["activity"]["id"]
        self.assertEqual(self.c.post(f"{API}/exercises/{self.s['ex']}/activities", headers=self.h["inst"],
                                     json={"type": "fill_code", "title": "ไม่มีเฉลย", "code_template": "x"}).status_code, 400)

    def test_uat_004_manage_answer(self):
        """UAT-004 จัดการคำตอบ: แก้เฉลยได้ และผู้เรียนไม่เห็นเฉลย"""
        ex, aid = self.s["ex"], self.s["act_fill"]
        self.ok(self.c.put(f"{API}/exercises/{ex}/activities/{aid}", headers=self.h["inst"], json={
            "type": "fill_code", "title": "เติมคำสั่งอ่านค่า", "score": 60,
            "code_template": "value = sensor.____()", "correct_answer": ["read", "read_value"]}))
        data = self.ok(self.c.get(f"{API}/exercises/{ex}", headers=self.h["stu"]))
        self.assertNotIn("correct_answer", str(data))

    def test_uat_005_score_settings(self):
        """UAT-005 ตั้งค่าคะแนน: บันทึก total_score และ XP ได้ ค่าติดลบถูกปฏิเสธ"""
        ex = self.s["ex"]
        data = self.ok(self.c.put(f"{API}/exercises/{ex}", json={"total_score": 80, "xp_reward": 30}, headers=self.h["inst"]))
        self.assertEqual(float(data.get("exercise", data)["total_score"]), 80.0)
        self.assertEqual(self.c.put(f"{API}/exercises/{ex}", json={"total_score": -5}, headers=self.h["inst"]).status_code, 400)
        self.ok(self.c.put(f"{API}/exercises/{ex}", json={"total_score": 100}, headers=self.h["inst"]))

    def test_uat_006_add_image(self):
        """UAT-006 เพิ่มรูปภาพในแบบฝึกหัด: อัปโหลด PNG ได้ ไฟล์ที่ไม่ใช่รูปถูกปฏิเสธ"""
        url = self.upload_png()
        bad = self.c.post(f"{API}/media/images", headers=self.h["inst"], content_type="multipart/form-data",
                          data={"file": (io.BytesIO(b"not an image"), "fake.png")})
        self.assertEqual(bad.status_code, 400)
        c = self.ok(self.c.post(f"{API}/exercises/{self.s['ex']}/contents", headers=self.h["inst"],
                                json={"type": "image", "content_data": url, "caption": "รูปเซนเซอร์"}))
        self.__class__.s["img_url"] = url
        self.assertTrue(c)

    def test_uat_007_show_image(self):
        """UAT-007 แสดงรูปภาพ: ผู้เรียนได้ลิงก์รูป และเปิดไฟล์รูปได้"""
        data = self.ok(self.c.get(f"{API}/exercises/{self.s['ex']}", headers=self.h["stu"]))
        urls = [c["content_data"] for c in data["exercise"]["contents_data"] if c["type"] == "image"]
        self.assertIn(self.s["img_url"], urls)
        self.assertEqual(self.c.get(self.s["img_url"]).status_code, 200)

    def test_uat_008_add_code(self):
        """UAT-008 เพิ่มตัวอย่างโค้ด"""
        self.ok(self.c.post(f"{API}/exercises/{self.s['ex']}/contents", headers=self.h["inst"],
                            json={"type": "code", "content_data": "print(sensor.read())", "language": "python"}))

    def test_uat_009_show_code(self):
        """UAT-009 แสดงตัวอย่างโค้ด: ผู้เรียนได้โค้ดครบพร้อมภาษา"""
        data = self.ok(self.c.get(f"{API}/exercises/{self.s['ex']}", headers=self.h["stu"]))
        code = [c for c in data["exercise"]["contents_data"] if c["type"] == "code"][0]
        self.assertEqual(code["content_data"], "print(sensor.read())")
        self.assertEqual(code["language"], "python")

    def test_uat_010_persist_and_take(self):
        """UAT-010 บันทึกข้อมูลแล้วเปิดใหม่ข้อมูลถูกต้อง + ผู้เรียนทำและส่งได้"""
        data = self.ok(self.c.get(f"{API}/exercises/{self.s['ex']}", headers=self.h["inst"]))["exercise"]
        self.assertEqual(data["title"], "แบบฝึกหัดเซนเซอร์ (แก้ไข)")
        self.assertEqual(len(data["contents_data"]), 2)
        self.ok(self.c.post(f"{API}/exercises/{self.s['ex']}/start", headers=self.h["stu"]))
        res = self.ok(self.c.post(f"{API}/exercises/{self.s['ex']}/submit", headers=self.h["stu"],
                                  json={"answers": {self.s["act_fill"]: "read"}}))["result"]
        self.assertTrue(res["activity_feedback"][self.s["act_fill"]]["is_correct"])
        # I-01: ทำแบบฝึกหัดผ่านไม่ถือว่าเรียนจบบท (ต้องกดปุ่ม "เรียนจบแล้ว")
        lp = LessonProgress.query.filter_by(user_id=self.u["stu"].user_id, lesson_id=self.l1.lesson_id).first()
        self.assertEqual(lp.status, "in_progress")

    # ================= แบบทดสอบ UAT-011 ถึง 025 =================
    def test_uat_011_create_quiz(self):
        """UAT-011 สร้างแบบทดสอบ (ผูกบทที่ 2): เจ้าของสร้างได้ อาจารย์อื่น/ผู้เรียนไม่ได้"""
        body = {"title": "แบบทดสอบท้ายบท MQTT", "course_id": self.cid, "lesson_id": str(self.l2.lesson_id),
                "passing_score": 60, "max_attempts": 2, "time_limit_minutes": 10}
        q = self.ok(self.c.post(f"{API}/quizzes", json=body, headers=self.h["inst"]))["quiz"]
        self.__class__.s["quiz"] = q["quiz_id"]
        self.assertEqual(self.c.post(f"{API}/quizzes", json=body, headers=self.h["inst2"]).status_code, 403)
        self.assertIn(self.c.post(f"{API}/quizzes", json=body, headers=self.h["stu"]).status_code, (401, 403))
        self.assertEqual(self.c.post(f"{API}/quizzes", json={**body, "title": " "}, headers=self.h["inst"]).status_code, 400)

    def test_uat_012_edit_quiz(self):
        """UAT-012 แก้ไขแบบทดสอบ"""
        q = self.ok(self.c.put(f"{API}/quizzes/{self.s['quiz']}", json={"description": "ทดสอบความเข้าใจ MQTT"}, headers=self.h["inst"]))["quiz"]
        self.assertEqual(q["description"], "ทดสอบความเข้าใจ MQTT")
        self.assertEqual(self.c.put(f"{API}/quizzes/{self.s['quiz']}", json={"title": "x"}, headers=self.h["inst2"]).status_code, 403)

    def _add_q(self, body, who="inst"):
        return self.c.post(f"{API}/quizzes/{self.s['quiz']}/questions", json=body, headers=self.h[who])

    def test_uat_013_multiple_choice(self):
        """UAT-013 คำถามปรนัย"""
        q = self.ok(self._add_q({"question_text": "MQTT ใช้รูปแบบการสื่อสารแบบใด", "question_type": "multiple_choice", "points": 1,
                                 "options": [{"option_text": "Publish/Subscribe", "is_correct": True},
                                             {"option_text": "Request/Response", "is_correct": False}]}))["question"]
        self.__class__.s["q_mc"] = q
        self.assertEqual(self._add_q({"question_text": "x", "question_type": "multiple_choice", "options": []}, "inst2").status_code, 403)

    def test_uat_014_matching(self):
        """UAT-014 คำถามจับคู่"""
        q = self.ok(self._add_q({"question_text": "จับคู่บทบาท", "question_type": "matching", "points": 1,
                                 "options": [{"option_text": "Broker -> ตัวกลาง", "is_correct": True},
                                             {"option_text": "Publisher -> ผู้ส่ง", "is_correct": True}]}))["question"]
        self.__class__.s["q_match"] = q

    def test_uat_015_ordering(self):
        """UAT-015 คำถามเรียงลำดับ"""
        q = self.ok(self._add_q({"question_text": "เรียงลำดับการส่งข้อมูล", "question_type": "ordering", "points": 1,
                                 "options": [{"option_text": "Sensor", "order_no": 1}, {"option_text": "ESP32", "order_no": 2},
                                             {"option_text": "Broker", "order_no": 3}]}))["question"]
        self.__class__.s["q_order"] = q

    def test_uat_016_short_answer(self):
        """UAT-016 คำถามแบบข้อความ: ต้องมีคำตอบที่ยอมรับ"""
        self.assertEqual(self._add_q({"question_text": "x", "question_type": "short_answer", "options": []}).status_code, 400)
        q = self.ok(self._add_q({"question_text": "พอร์ตมาตรฐานของ MQTT คือ", "question_type": "short_answer", "points": 1,
                                 "options": ["1883"]}))["question"]
        self.__class__.s["q_short"] = q

    def test_uat_017_question_image(self):
        """UAT-017 เพิ่มรูปภาพประกอบคำถาม"""
        url = self.upload_png()
        q = self.s["q_mc"]
        data = self.ok(self.c.put(f"{API}/quizzes/{self.s['quiz']}/questions/{q['question_id']}",
                                  json={"image_url": url}, headers=self.h["inst"]))
        self.assertEqual(data.get("question", data)["image_url"], url)
        self.__class__.s["q_img"] = url

    def test_uat_018_question_image_shown(self):
        """UAT-018 แสดงรูปภาพในคำถามแก่ผู้เรียน (หลังเรียนบทที่ 1 จบ)"""
        # ผู้เรียนกด "เรียนจบแล้ว" ในบทที่ 1 (จำลองด้วยการบันทึกสถานะตรง)
        lp = LessonProgress.query.filter_by(user_id=self.u["stu"].user_id, lesson_id=self.l1.lesson_id).first()
        if lp is None:
            lp = LessonProgress(user_id=self.u["stu"].user_id, lesson_id=self.l1.lesson_id)
            db.session.add(lp)
        lp.status = "completed"
        db.session.commit()
        data = self.ok(self.c.get(f"{API}/quizzes/{self.s['quiz']}", headers=self.h["stu"]))
        mc = [q for q in data["questions"] if q["question_id"] == self.s["q_mc"]["question_id"]][0]
        self.assertEqual(mc["image_url"], self.s["q_img"])

    def test_uat_019_question_video(self):
        """UAT-019 วิดีโอในคำถาม: ลิงก์ https บันทึกได้ ลิงก์ไม่ปลอดภัยถูกปฏิเสธ"""
        qid = self.s["q_order"]["question_id"]
        url = f"{API}/quizzes/{self.s['quiz']}/questions/{qid}"
        self.assertEqual(self.c.put(url, json={"video_url": "javascript:alert(1)"}, headers=self.h["inst"]).status_code, 400)
        data = self.ok(self.c.put(url, json={"video_url": "https://www.youtube.com/watch?v=abc"}, headers=self.h["inst"]))
        self.assertEqual(data.get("question", data)["video_url"], "https://www.youtube.com/watch?v=abc")

    def test_uat_020_question_code(self):
        """UAT-020 ตัวอย่างโค้ดในคำถาม"""
        qid = self.s["q_short"]["question_id"]
        data = self.ok(self.c.put(f"{API}/quizzes/{self.s['quiz']}/questions/{qid}",
                                  json={"code_snippet": "client.connect(host, ____)", "code_language": "python"}, headers=self.h["inst"]))
        self.assertEqual(data.get("question", data)["code_language"], "python")

    def test_uat_021_edit_question(self):
        """UAT-021 แก้ไขคำถาม"""
        q = self.s["q_mc"]
        data = self.ok(self.c.put(f"{API}/quizzes/{self.s['quiz']}/questions/{q['question_id']}",
                                  json={"question_text": "MQTT สื่อสารแบบใด"}, headers=self.h["inst"]))
        self.assertEqual(data.get("question", data)["question_text"], "MQTT สื่อสารแบบใด")

    def test_uat_022_question_persisted(self):
        """UAT-022 บันทึกคำถามแล้วเปิดใหม่ (มุมมองผู้สอน)"""
        data = self.ok(self.c.get(f"{API}/quizzes/{self.s['quiz']}?mode=manage", headers=self.h["inst"]))
        quiz = data.get("quiz", data)
        texts = [q["question_text"] for q in quiz["questions"]]
        self.assertIn("MQTT สื่อสารแบบใด", texts)
        self.assertEqual(len(texts), 4)

    def test_uat_023_student_view_no_answers(self):
        """UAT-023 ผู้เรียนเห็นคำถามแต่ไม่เห็นเฉลย"""
        data = self.ok(self.c.get(f"{API}/quizzes/{self.s['quiz']}", headers=self.h["stu"]))
        self.assertNotIn("is_correct", str(data))
        self.assertNotIn("1883", str(data))
        self.assertEqual(len(data["questions"]), 4)

    def test_uat_024_submit(self):
        """UAT-024 ส่งคำตอบ"""
        att = self.ok(self.c.post(f"{API}/quizzes/{self.s['quiz']}/attempts", headers=self.h["stu"]))["attempt"]
        mc = self.s["q_mc"]
        correct_opt = [o for o in mc["options"] if o["is_correct"]][0]["option_id"]
        order_ids = [o["option_id"] for o in self.s["q_order"]["options"]]
        res = self.ok(self.c.post(f"{API}/quizzes/{self.s['quiz']}/submit", headers=self.h["stu"], json={
            "attempt_id": att["attempt_id"],
            "answers": [
                {"question_id": mc["question_id"], "option_id": correct_opt},
                {"question_id": self.s["q_match"]["question_id"], "matches": [{"left": "Broker", "right": "ตัวกลาง"}, {"left": "Publisher", "right": "ผู้ส่ง"}]},
                {"question_id": self.s["q_order"]["question_id"], "ordered_option_ids": order_ids},
                {"question_id": self.s["q_short"]["question_id"], "text_answer": " 1883 "},
            ]}))
        self.__class__.s["result1"] = res
        self.assertEqual(self.c.post(f"{API}/quizzes/{self.s['quiz']}/submit", headers=self.h["stu"],
                                     json={"attempt_id": att["attempt_id"], "answers": []}).status_code, 409)

    def test_uat_025_score_feedback(self):
        """UAT-025 คะแนน ผ่าน/ไม่ผ่าน เฉลย คำอธิบาย และ Feedback"""
        r = self.s["result1"]
        self.assertEqual(float(r["percentage"]), 100.0)
        self.assertTrue(r["is_passed"])
        review = self.ok(self.c.get(f"{API}/quizzes/{self.s['quiz']}/answer-review", headers=self.h["stu"]))
        self.assertEqual(len(review["reviews"]), 4)
        self.assertTrue(all("correct_answer" in x for x in review["reviews"]))

    # ================= ผู้ดูแลระบบ UAT-026 ถึง 040 =================
    def test_uat_026_admin_login(self):
        """UAT-026 Admin เข้าสู่ระบบได้ รหัสผิดถูกปฏิเสธ"""
        res = self.ok(self.c.post(f"{API}/auth/login", json={"email": "admin@uat2.test", "password": self.PASSWORD}))
        self.assertIn("admin", str(res))
        self.assertEqual(self.c.post(f"{API}/auth/login", json={"email": "admin@uat2.test", "password": "wrong"}).status_code, 401)

    def test_uat_027_dashboard(self):
        """UAT-027 Dashboard ใช้ข้อมูลจริง และผู้เรียนเข้าไม่ได้"""
        self.ok(self.c.get(f"{API}/admin/dashboard/admin-stats", headers=self.h["admin"]))
        self.assertEqual(self.c.get(f"{API}/admin/dashboard/admin-stats", headers=self.h["stu"]).status_code, 403)

    def test_uat_028_user_list(self):
        """UAT-028 รายการผู้ใช้ตามสิทธิ์"""
        data = self.ok(self.c.get(f"{API}/admin/users?per_page=100", headers=self.h["admin"]))
        self.assertGreaterEqual(len(data.get("users", [])), 4)
        self.assertEqual(self.c.get(f"{API}/admin/users", headers=self.h["inst"]).status_code, 403)

    def test_uat_029_user_search(self):
        """UAT-029 ค้นหาผู้ใช้"""
        data = self.ok(self.c.get(f"{API}/admin/users?search=stu2", headers=self.h["admin"]))
        emails = [u["email"] for u in data["users"]]
        self.assertEqual(emails, ["stu2@uat2.test"])

    def test_uat_030_user_detail(self):
        """UAT-030 รายละเอียดผู้ใช้ ไม่มีรหัสผ่านใน response"""
        data = self.ok(self.c.get(f"{API}/admin/users/{self.u['stu'].user_id}", headers=self.h["admin"]))
        self.assertIn("stu@uat2.test", str(data))
        self.assertNotIn("password_hash", str(data))

    def test_uat_031_user_edit(self):
        """UAT-031 แก้ไขผู้ใช้"""
        self.ok(self.c.patch(f"{API}/admin/users/{self.u['stu2'].user_id}", json={"display_name": "นักเรียนสอง"}, headers=self.h["admin"]))
        data = self.ok(self.c.get(f"{API}/admin/users/{self.u['stu2'].user_id}", headers=self.h["admin"]))
        self.assertIn("นักเรียนสอง", str(data))

    def test_uat_032_role_management(self):
        """UAT-032 จัดการบทบาท: Admin เปลี่ยนผู้เรียนเป็นผู้สอนได้ แต่ตั้งใครเป็น admin ไม่ได้"""
        uid = self.u["stu2"].user_id
        self.ok(self.c.put(f"{API}/admin/users/{uid}/roles", json={"roles": ["student", "instructor"]}, headers=self.h["admin"]))
        self.assertEqual(self.c.put(f"{API}/admin/users/{uid}/roles", json={"roles": ["admin"]}, headers=self.h["admin"]).status_code, 403)
        self.ok(self.c.put(f"{API}/admin/users/{uid}/roles", json={"roles": ["student"]}, headers=self.h["admin"]))

    def test_uat_033_superadmin_protected(self):
        """UAT-033 Admin ทั่วไปแก้/ระงับ/ลบ บัญชี Super Admin ไม่ได้"""
        sid = self.u["superadmin"].user_id
        self.assertEqual(self.c.patch(f"{API}/admin/users/{sid}", json={"display_name": "x"}, headers=self.h["admin"]).status_code, 403)
        self.assertEqual(self.c.put(f"{API}/admin/users/{sid}/status", json={"status": "suspended"}, headers=self.h["admin"]).status_code, 403)
        self.assertEqual(self.c.delete(f"{API}/admin/users/{sid}", headers=self.h["admin"]).status_code, 403)

    def test_uat_034_course_list(self):
        """UAT-034 รายการคอร์ส"""
        data = self.ok(self.c.get(f"{API}/classrooms", headers=self.h["admin"]))
        self.assertIn("คอร์ส UAT Phase 2", [c["title"] for c in data["classrooms"]])

    def test_uat_035_course_detail(self):
        """UAT-035 รายละเอียดคอร์ส"""
        data = self.ok(self.c.get(f"{API}/classrooms/{self.cid}", headers=self.h["admin"]))
        self.assertEqual(data["classroom"]["title"], "คอร์ส UAT Phase 2")

    def test_uat_036_lessons_of_course(self):
        """UAT-036 บทเรียนสัมพันธ์กับคอร์ส"""
        data = self.ok(self.c.get(f"{API}/classrooms/{self.cid}/lessons", headers=self.h["admin"]))
        self.assertEqual([l["title"] for l in data["lessons"]], ["บทที่ 1 เซนเซอร์", "บทที่ 2 MQTT"])

    def test_uat_037_manage_exercises(self):
        """UAT-037 หน้าจัดการแบบฝึกหัด: Admin เห็นทั้งหมด อาจารย์อื่นเห็นว่าง ผู้เรียนเห็นว่าง"""
        self.assertEqual(len(self.ok(self.c.get(f"{API}/exercises?scope=manage", headers=self.h["admin"]))["exercises"]), 1)
        self.assertEqual(self.ok(self.c.get(f"{API}/exercises?scope=manage", headers=self.h["inst2"]))["exercises"], [])
        self.assertEqual(self.ok(self.c.get(f"{API}/exercises?scope=manage", headers=self.h["stu"]))["exercises"], [])

    def test_uat_038_manage_quizzes(self):
        """UAT-038 หน้าจัดการแบบทดสอบ: Admin เห็น, อาจารย์อื่นไม่เห็น"""
        self.assertEqual(len(self.ok(self.c.get(f"{API}/quizzes", headers=self.h["admin"]))["quizzes"]), 1)
        self.assertEqual(self.ok(self.c.get(f"{API}/quizzes", headers=self.h["inst2"]))["quizzes"], [])

    def test_uat_039_learner_progress(self):
        """UAT-039 ความก้าวหน้าผู้เรียน: ผู้สอน/Admin ดูรายคนได้ อาจารย์อื่นและผู้เรียนดูไม่ได้"""
        url = f"{API}/classrooms/{self.cid}/learners/{self.u['stu'].user_id}/progress"
        data = self.ok(self.c.get(url, headers=self.h["inst"]))
        self.assertEqual(data["lessons_total"], 2)
        self.assertEqual(data["lessons"][0]["status"], "completed")  # กด "เรียนจบแล้ว" ใน UAT-018
        self.assertGreaterEqual(len(data["exercises"][0]["attempts"]), 1)
        self.ok(self.c.get(url, headers=self.h["admin"]))
        self.assertEqual(self.c.get(url, headers=self.h["inst2"]).status_code, 403)
        self.assertEqual(self.c.get(url, headers=self.h["stu"]).status_code, 403)

    def test_uat_040_scores(self):
        """UAT-040 ผลคะแนน: ผู้สอนเห็นผลของผู้เรียน ผู้เรียนเห็นเฉพาะของตัวเอง"""
        data = self.ok(self.c.get(f"{API}/quizzes/{self.s['quiz']}/attempts", headers=self.h["inst"]))
        self.assertEqual(len(data["attempts"]), 1)
        mine = self.ok(self.c.get(f"{API}/quizzes/{self.s['quiz']}/attempts", headers=self.h["stu2"]))
        self.assertEqual(mine["attempts"], [])
        # ตารางคะแนนทั้งคอร์ส + Export CSV (Phase 2 ข้อ 19)
        gb = self.ok(self.c.get(f"{API}/classrooms/{self.cid}/gradebook", headers=self.h["inst"]))
        stu = [r for r in gb["learners"] if r["email"] == "stu@uat2.test"][0]
        self.assertEqual(stu["quizzes"][self.s["quiz"]]["best_percentage"], 100.0)
        csv_res = self.c.get(f"{API}/classrooms/{self.cid}/gradebook/export", headers=self.h["inst"])
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn("stu@uat2.test", csv_res.get_data(as_text=True))
        self.assertEqual(self.c.get(f"{API}/classrooms/{self.cid}/gradebook", headers=self.h["inst2"]).status_code, 403)

    # ================= สิทธิ์ UAT-041 ถึง 042 =================
    def test_uat_041_student_blocked_from_admin(self):
        """UAT-041 ผู้เรียนเข้า API ของ Admin ไม่ได้"""
        for path in ("/admin/users", "/admin/dashboard/admin-stats", "/admin/audit-logs", "/admin/reports/summary"):
            self.assertIn(self.c.get(f"{API}{path}", headers=self.h["stu"]).status_code, (401, 403), path)
        self.assertEqual(self.c.get(f"{API}/admin/users").status_code, 401)

    def test_uat_042_logout(self):
        """UAT-042 ออกจากระบบแล้ว token เดิมใช้ไม่ได้"""
        login = self.ok(self.c.post(f"{API}/auth/login", json={"email": "stu2@uat2.test", "password": self.PASSWORD}))
        token = login.get("access_token") or login.get("tokens", {}).get("access_token")
        self.assertTrue(token, login)
        h = {"Authorization": f"Bearer {token}"}
        self.ok(self.c.get(f"{API}/auth/me", headers=h))
        self.ok(self.c.post(f"{API}/auth/logout", headers=h, json={"refresh_token": login.get("refresh_token")}))
        self.assertEqual(self.c.get(f"{API}/auth/me", headers=h).status_code, 401)

    # ================= แบบฝึกหัด UAT-043 ถึง 045 =================
    def _ex2(self):
        if "ex2" not in self.s:
            ex = self.ok(self.c.post(f"{API}/exercises", headers=self.h["inst"], json={
                "lesson_id": str(self.l1.lesson_id), "title": "จับคู่และเรียงลำดับ", "status": "published", "total_score": 100}))
            self.__class__.s["ex2"] = ex.get("exercise", ex)["exercise_id"]
        return self.s["ex2"]

    def test_uat_043_exercise_matching(self):
        """UAT-043 แบบฝึกหัดจับคู่: ตรวจตามเฉลย ได้คะแนนตามสัดส่วน"""
        ex = self._ex2()
        a = self.ok(self.c.post(f"{API}/exercises/{ex}/activities", headers=self.h["inst"], json={
            "type": "matching", "title": "จับคู่อุปกรณ์", "score": 50,
            "pairs": [{"left": "DHT22", "right": "อุณหภูมิ"}, {"left": "LDR", "right": "แสง"}]}))["activity"]
        self.__class__.s["act_m"] = a["id"]

    def test_uat_044_exercise_ordering(self):
        """UAT-044 แบบฝึกหัดเรียงลำดับ + ส่งคำตอบทั้งสองกิจกรรม"""
        ex = self._ex2()
        a = self.ok(self.c.post(f"{API}/exercises/{ex}/activities", headers=self.h["inst"], json={
            "type": "ordering", "title": "ลำดับข้อมูล", "score": 50, "items": ["Sensor", "ESP32", "Cloud"]}))["activity"]
        self.ok(self.c.post(f"{API}/exercises/{ex}/start", headers=self.h["stu"]))
        res = self.ok(self.c.post(f"{API}/exercises/{ex}/submit", headers=self.h["stu"], json={"answers": {
            self.s["act_m"]: {"DHT22": "อุณหภูมิ", "LDR": "อุณหภูมิ"}, a["id"]: ["Sensor", "ESP32", "Cloud"]}}))["result"]
        self.assertEqual(res["activity_feedback"][self.s["act_m"]]["score"], 25.0)
        self.assertTrue(res["activity_feedback"][a["id"]]["is_correct"])
        self.assertEqual(float(res["score"]), 75.0)

    def test_uat_045_iot_mission(self):
        """UAT-045 ภารกิจ IoT (ผ่านกิจกรรม Mission ในแบบฝึกหัด)"""
        ex = self._ex2()
        a = self.ok(self.c.post(f"{API}/exercises/{ex}/activities", headers=self.h["inst"], json={
            "type": "mission", "title": "ต่อเซนเซอร์เข้ากับแดชบอร์ด", "score": 0, "goal": "แสดงค่าอุณหภูมิบนแดชบอร์ด"}))["activity"]
        self.assertEqual(a["goal"], "แสดงค่าอุณหภูมิบนแดชบอร์ด")

        # ข้อ 5: IoT 101 อยู่ในระบบคอร์สจริงแล้ว (flask seed-iot101) ผู้เรียนเปิด Mission ท้ายบท ทำ และบันทึกผลได้
        import uuid as _uuid
        from app.models.classroom import ClassroomMember, Lesson
        from app.models.exercise import Exercise
        from app.models.gamification import Mission, MissionProgress
        from app.seed_data import iot101_content
        from app.services.iot101_seed_service import seed_iot101_course

        course_id = _uuid.UUID(seed_iot101_course()["course_id"])
        stu = self.u["stu"]
        if not ClassroomMember.query.filter_by(classroom_id=course_id, user_id=stu.user_id).first():
            db.session.add(ClassroomMember(classroom_id=course_id, user_id=stu.user_id, status="enrolled"))
            db.session.commit()
        lesson0 = Lesson.query.filter_by(classroom_id=course_id, sequence_no=0).first()
        spec = iot101_content.CHAPTERS[0]["mission"]
        mission_ex = Exercise.query.filter_by(lesson_id=lesson0.lesson_id, title=spec["title"]).first()
        view = self.ok(self.c.get(f"{API}/exercises/{mission_ex.exercise_id}", headers=self.h["stu"]))["exercise"]
        self.assertEqual(len(view["activities_data"]), 3)
        self.ok(self.c.post(f"{API}/exercises/{mission_ex.exercise_id}/start", headers=self.h["stu"]))
        answers = {}
        for act, a_spec in zip(mission_ex.activities_data, spec["activities"]):
            if act["type"] == "matching":
                answers[act["id"]] = {p["left"]: p["right"] for p in a_spec["pairs"]}
            elif act["type"] == "ordering":
                answers[act["id"]] = list(a_spec["items"])
            else:
                answers[act["id"]] = "ต้นไม้เหี่ยว: ต้องรู้ความชื้นในดินและอุณหภูมิ"
        result = self.ok(self.c.post(f"{API}/exercises/{mission_ex.exercise_id}/submit", headers=self.h["stu"],
                                     json={"answers": answers}))["result"]
        self.assertTrue(result["is_passed"])
        mission_title = next(x["title"] for x in mission_ex.activities_data if x["type"] == "mission")
        m = Mission.query.filter_by(title=mission_title).first()
        self.assertEqual(MissionProgress.query.filter_by(user_id=stu.user_id, mission_id=m.mission_id).first().status, "completed")

    # ================= แบบทดสอบ UAT-046 ถึง 048 =================
    def test_uat_046_lesson_quiz(self):
        """UAT-046 แบบทดสอบท้ายบท: ผู้เรียนที่ยังไม่จบบทก่อนหน้าเริ่มไม่ได้"""
        data = self.ok(self.c.get(f"{API}/classrooms/{self.cid}/quizzes", headers=self.h["stu2"]))
        q = data["quizzes"][0]
        self.assertEqual(q["lesson_title"], "บทที่ 2 MQTT")
        self.assertTrue(q["is_locked"])
        self.assertEqual(self.c.post(f"{API}/quizzes/{self.s['quiz']}/attempts", headers=self.h["stu2"]).status_code, 403)

    def test_uat_047_max_attempts(self):
        """UAT-047 จำนวนครั้ง: ทำได้ 2 ครั้ง ครั้งที่ 3 ถูกปฏิเสธ"""
        att = self.ok(self.c.post(f"{API}/quizzes/{self.s['quiz']}/attempts", headers=self.h["stu"]))["attempt"]
        self.ok(self.c.post(f"{API}/quizzes/{self.s['quiz']}/submit", headers=self.h["stu"], json={"attempt_id": att["attempt_id"], "answers": []}))
        res = self.c.post(f"{API}/quizzes/{self.s['quiz']}/attempts", headers=self.h["stu"])
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.get_json()["code"], "MAX_ATTEMPTS_REACHED")

    def test_uat_048_time_limit(self):
        """UAT-048 ระยะเวลา: ส่งหลังหมดเวลา (+ช่วงผ่อนผัน) ถูกปฏิเสธ"""
        from datetime import datetime, timedelta, timezone
        from app.models.quiz import QuizAttempt
        quiz = self.ok(self.c.post(f"{API}/quizzes", headers=self.h["inst"], json={
            "title": "จับเวลา", "course_id": self.cid, "time_limit_minutes": 1}))["quiz"]
        self.c.post(f"{API}/quizzes/{quiz['quiz_id']}/questions", headers=self.h["inst"], json={
            "question_text": "1+1", "question_type": "short_answer", "options": ["2"]})
        att = self.ok(self.c.post(f"{API}/quizzes/{quiz['quiz_id']}/attempts", headers=self.h["stu"]))["attempt"]
        row = db.session.get(QuizAttempt, __import__("uuid").UUID(att["attempt_id"]))
        row.started_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.session.commit()
        res = self.c.post(f"{API}/quizzes/{quiz['quiz_id']}/submit", headers=self.h["stu"], json={"attempt_id": att["attempt_id"], "answers": []})
        self.assertEqual(res.status_code, 400)
        self.assertIn("หมดเวลา", res.get_json()["message"])

    # ================= ลบข้อมูล (CRUD: Delete) =================
    def test_uat_zz_delete_permissions(self):
        """CRUD-ลบ: อาจารย์อื่นลบไม่ได้ เจ้าของลบคำถาม แบบฝึกหัด และแบบทดสอบได้"""
        qid = self.s["q_short"]["question_id"]
        self.assertEqual(self.c.delete(f"{API}/quizzes/{self.s['quiz']}/questions/{qid}", headers=self.h["inst2"]).status_code, 403)
        self.ok(self.c.delete(f"{API}/quizzes/{self.s['quiz']}/questions/{qid}", headers=self.h["inst"]))
        self.assertEqual(self.c.delete(f"{API}/exercises/{self.s['ex2']}", headers=self.h["inst2"]).status_code, 403)
        self.ok(self.c.delete(f"{API}/exercises/{self.s['ex2']}", headers=self.h["inst"]))
        self.assertEqual(self.c.get(f"{API}/exercises/{self.s['ex2']}", headers=self.h["inst"]).status_code, 404)
        self.ok(self.c.delete(f"{API}/quizzes/{self.s['quiz']}", headers=self.h["inst"]))
        self.assertEqual(self.c.get(f"{API}/quizzes/{self.s['quiz']}", headers=self.h["inst"]).status_code, 404)


if __name__ == "__main__":
    unittest.main()
