# =====================================================================
# test_phase2_dashboard_stats.py
# ปรับปรุง Super Admin Dashboard (หลังทดสอบ Phase 2)
# 1. นับผู้เรียน/ผู้สอนตามบทบาทหลักเหมือนกันทุกส่วน (บัญชีหลายบทบาทนับตามบทบาทสูงสุด)
# 2. สถานะหลักสูตรครบทุกสถานะ (รวมรอตรวจ) ผลรวมเท่ากับคอร์สทั้งหมด
# 3. สถิติกิจกรรมการเรียนรู้จากข้อมูลจริง (LessonProgress / QuizAttempt / ExerciseAttempt)
# 5. รายละเอียด Audit Log แบบเก่า (ข้อความ dict ของ Python) แปลงเป็นข้อมูลอ่านได้ โดยไม่แก้ฐานข้อมูล
# ใช้ PostgreSQL ทดสอบ (TEST_DATABASE_URL) ตรวจแบบเทียบค่าก่อน/หลัง จึงไม่ขึ้นกับข้อมูลเดิมในฐานข้อมูล
# =====================================================================
import uuid
from datetime import datetime, timezone

import pytest
from flask_jwt_extended import create_access_token

from app import create_app
from app.config import TestingPostgresConfig
from app.extensions import db, limiter
from app.models.admin import AuditLog
from app.models.classroom import Classroom, Lesson
from app.models.progress import LessonProgress
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.services.audit_log_service import AuditLogService, parse_details

PREFIX = "dash2_"


def _user(email, *roles):
    user = User(email=email, status="active")
    user.set_password("Password123")
    db.session.add(user)
    db.session.flush()
    db.session.add(UserProfile(user_id=user.user_id, display_name=email.split("@")[0]))
    user.roles = [Role.query.filter_by(role_name=r).first() for r in roles]
    return user


@pytest.fixture(scope="module")
def ctx():
    app = create_app(TestingPostgresConfig)
    limiter.enabled = False
    with app.app_context():
        seed_default_roles()
        tag = uuid.uuid4().hex[:6]
        sa = _user(f"{PREFIX}sa_{tag}@test.com", "super_admin")
        inst = _user(f"{PREFIX}inst_{tag}@test.com", "instructor")
        db.session.commit()
        client = app.test_client()
        headers = {"Authorization": f"Bearer {create_access_token(identity=str(sa.user_id))}"}
        yield {"app": app, "c": client, "h": headers, "tag": tag, "inst": inst}


def _stats(ctx):
    res = ctx["c"].get("/api/v1/admin/dashboard/superadmin-stats", headers=ctx["h"])
    assert res.status_code == 200, res.get_json()
    return res.get_json()


def test_01_course_status_sum_includes_pending(ctx):
    before = _stats(ctx)
    db.session.add(Classroom(instructor_id=ctx["inst"].user_id, title=f"{PREFIX}pending {ctx['tag']}", status="pending"))
    db.session.commit()
    after = _stats(ctx)
    assert after["pendingCourses"] == before["pendingCourses"] + 1
    parts = after["publishedCourses"] + after["draftCourses"] + after["pendingCourses"] + after["archivedCourses"]
    assert parts == after["totalCourses"]


def test_02_instructor_counts_use_primary_role(ctx):
    before = _stats(ctx)
    _user(f"{PREFIX}instadmin_{ctx['tag']}@test.com", "instructor", "admin")  # บทบาทหลัก = admin
    _user(f"{PREFIX}inst2_{ctx['tag']}@test.com", "instructor")
    db.session.commit()
    after = _stats(ctx)
    assert after["totalInstructors"] == before["totalInstructors"] + 1
    assert after["totalInstructors"] == after["usersByPrimaryRole"]["instructor"]
    assert after["activeInstructors"] <= after["totalInstructors"]
    assert after["instructorsWithCourses"] <= after["totalInstructors"]


def test_03_learning_activity_real_data_students_only(ctx):
    before = _stats(ctx)["learningActivity"]
    tag = ctx["tag"]
    student = _user(f"{PREFIX}stu_{tag}@test.com", "student")
    multi = _user(f"{PREFIX}stuinst_{tag}@test.com", "student", "instructor")  # นับเป็นผู้สอน
    course = Classroom(instructor_id=ctx["inst"].user_id, title=f"{PREFIX}course {tag}", status="active")
    db.session.add(course)
    db.session.flush()
    lesson = Lesson(classroom_id=course.classroom_id, title="บท 1", sequence_no=1)
    db.session.add(lesson)
    db.session.flush()
    now = datetime.now(timezone.utc)
    for u in (student, multi):
        db.session.add(LessonProgress(user_id=u.user_id, lesson_id=lesson.lesson_id, status="completed", completed_at=now))
    db.session.commit()

    after = _stats(ctx)["learningActivity"]
    assert after["lessonsCompleted"] == before["lessonsCompleted"] + 1
    assert after["activeLearners30d"] == before["activeLearners30d"] + 1
    assert after["totalStudents"] == before["totalStudents"] + 1
    assert len(after["trend"]) == after["trendDays"] == 14
    assert after["trend"][-1]["lessonsCompleted"] == before["trend"][-1]["lessonsCompleted"] + 1
    for key in ("quizAttemptsSubmitted", "exerciseAttemptsSubmitted", "quizResultsCount", "quizPassRate", "avgQuizScore"):
        assert key in after


def test_04_usage_overview_total_students_matches_learning_summary(ctx):
    usage = ctx["c"].get("/api/v1/admin/usage-overview?range=7d", headers=ctx["h"]).get_json()
    summary = _stats(ctx)["learningActivity"]
    assert usage["totalStudents"] == summary["totalStudents"]
    assert "missionsCompleted" in usage  # โครงสร้าง API เดิมยังอยู่ครบ


def test_05_audit_details_legacy_python_dict_is_readable(ctx):
    assert parse_details("{'email': 'a@b.c', 'roles': ['admin']}") == {"email": "a@b.c", "roles": ["admin"]}
    assert parse_details({"x": 1}) == {"x": 1}
    assert parse_details("ข้อความธรรมดา") == "ข้อความธรรมดา"
    assert parse_details("{bad") == "{bad"
    assert parse_details("__import__('os')") == "__import__('os')"  # ไม่รันโค้ด
    assert parse_details(None) is None

    marker = f"{PREFIX}{ctx['tag']}@x.test"
    log = AuditLog(action="USER_LOGIN", entity_type="user", details=f"{{'email': '{marker}'}}")
    db.session.add(log)
    db.session.commit()
    row = AuditLogService._row(log)
    assert log.details == f"{{'email': '{marker}'}}"  # ข้อมูลในฐานข้อมูลไม่ถูกแก้
    assert row["details_data"] == {"email": marker}
    assert row["action_label"] == "เข้าสู่ระบบ"

    stats = _stats(ctx)
    login_rows = [a for a in stats["recentActivities"] if a["action"] == "USER_LOGIN"]
    assert all(a["title"] == "เข้าสู่ระบบ" for a in login_rows)


def test_06_instructor_email_only_for_admin(ctx):
    """ตัวกรองอาจารย์: Admin ได้อีเมลผู้สอนไว้แสดงแทนชื่อ ส่วน Guest ไม่เห็นอีเมล"""
    title = f"{PREFIX}noname {ctx['tag']}"
    nameless = User(email=f"{PREFIX}noname_{ctx['tag']}@test.com", status="active")
    nameless.set_password("Password123")
    nameless.roles = [Role.query.filter_by(role_name="instructor").first()]
    db.session.add(nameless)
    db.session.flush()
    db.session.add(Classroom(instructor_id=nameless.user_id, title=title, status="active"))
    db.session.commit()

    admin_list = ctx["c"].get("/api/v1/classrooms", headers=ctx["h"]).get_json()["classrooms"]
    row = next(c for c in admin_list if c["title"] == title)
    assert row["instructor_name"] is None
    assert row["instructor_email"] == nameless.email

    guest_list = ctx["c"].get("/api/v1/classrooms").get_json()["classrooms"]
    assert all("instructor_email" not in c for c in guest_list)
