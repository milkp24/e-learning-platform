# =====================================================================
# test_phase2_iot101_course.py
# Phase 2 ข้อ 5 / UAT-045: ภารกิจ IoT ดึงจากระบบคอร์สจริงและบันทึกผลได้
# - flask seed-iot101 สร้างคอร์สครบ Chapter 0–7, 46 EP, Mission ท้ายบท 8 ชุด, แบบทดสอบ 63 ข้อ
# - รันซ้ำได้: จำนวนไม่เพิ่ม id ของ EP/เนื้อหา/กิจกรรมคงเดิม (ความก้าวหน้าเดิมไม่หลุด)
# - ผู้เรียนทำ Mission บทแรก ส่งคำตอบ ได้คะแนนตามเฉลย และนับเป็น "สำเร็จภารกิจ"
# - Mission บทที่ยังล็อกอยู่ (Final Mission) เริ่มทำไม่ได้
# ใช้ PostgreSQL ทดสอบ (TEST_DATABASE_URL)
# =====================================================================
import uuid

import pytest
from flask_jwt_extended import create_access_token

from app import create_app
from app.config import TestingPostgresConfig
from app.extensions import db, limiter
from app.models.classroom import Chapter, ClassroomMember, Content, Episode, Lesson
from app.models.exercise import Exercise
from app.models.gamification import Mission, MissionProgress
from app.models.quiz import Quiz, QuizQuestion
from app.models.role import Role, seed_default_roles
from app.models.user import User, UserProfile
from app.seed_data import iot101_content as content
from app.services.iot101_seed_service import seed_iot101_course

API = "/api/v1"


def _student(tag):
    u = User(email=f"iot101_stu_{tag}@test.com", status="active")
    u.set_password("Password123")
    db.session.add(u)
    db.session.flush()
    db.session.add(UserProfile(user_id=u.user_id, display_name="ผู้เรียน IoT"))
    u.roles = [Role.query.filter_by(role_name="student").first()]
    return u


@pytest.fixture(scope="module")
def env():
    app = create_app(TestingPostgresConfig)
    limiter.enabled = False
    with app.app_context():
        seed_default_roles()
        first = seed_iot101_course()
        course_id = uuid.UUID(first["course_id"])
        tag = uuid.uuid4().hex[:6]
        stu = _student(tag)
        db.session.add(ClassroomMember(classroom_id=course_id, user_id=stu.user_id, status="enrolled"))
        db.session.commit()
        h = {"Authorization": f"Bearer {create_access_token(identity=str(stu.user_id))}"}
        yield {"c": app.test_client(), "h": h, "stu": stu, "course_id": course_id, "first": first}


def _mission(course_id, seq):
    from app.services.iot101_seed_service import pick_course_lesson
    chapter = next(c for c in content.CHAPTERS if c["seq"] == seq)
    lesson = pick_course_lesson(course_id, seq, chapter["title"])
    spec = chapter["mission"]
    return Exercise.query.filter_by(lesson_id=lesson.lesson_id, title=spec["title"]).first(), spec


def test_01_course_structure_matches_design(env):
    cid = env["course_id"]
    s = env["first"]
    assert (s["chapters"], s["episodes"], s["missions"], s["questions"]) == (8, 46, 8, 63)
    # บทซ้ำจากข้อมูลเก่าถูกเก็บเป็นฉบับร่าง (flask cleanup-demo-data) จึงนับเฉพาะบทที่เผยแพร่
    lessons = Lesson.query.filter(Lesson.classroom_id == cid, Lesson.status != "draft").order_by(Lesson.sequence_no).all()
    assert [l.sequence_no for l in lessons] == list(range(8))
    assert lessons[1].title == "Chapter 1: มอบประสาทสัมผัสให้เมือง"
    assert Chapter.query.filter_by(course_id=cid).count() == 8
    eps = Episode.query.filter_by(lesson_id=lessons[1].lesson_id).order_by(Episode.sequence_no).all()
    assert eps[0].title == "EP.1.1 — ต้นไม้กำลังบอกอะไรเรา"
    captions = [c.caption for c in Content.query.filter_by(episode_id=eps[0].episode_id).order_by(Content.sequence_no)]
    assert captions == ["ปัญหา", "อุปกรณ์ / แนวคิดใหม่", "ความสามารถ", "ข้อจำกัด", "Architecture", "กิจกรรม", "Simulation", "ปลดล็อก / ปัญหาถัดไป"]
    total_q = sum(QuizQuestion.query.filter_by(quiz_id=q.quiz_id).count() for q in Quiz.query.filter_by(course_id=cid))
    assert total_q == 63


def test_02_course_visible_in_catalog(env):
    rows = env["c"].get(f"{API}/classrooms").get_json()["classrooms"]
    assert any(r["classroom_id"] == str(env["course_id"]) and r["status"] == "active" for r in rows)


def test_03_reseed_is_idempotent_and_keeps_ids(env):
    cid = env["course_id"]
    ep_ids = sorted(str(e.episode_id) for l in Lesson.query.filter_by(classroom_id=cid) for e in l.episodes)
    content_ids = sorted(str(c.content_id) for c in Content.query.join(Episode).join(Lesson).filter(Lesson.classroom_id == cid))
    ex, _ = _mission(cid, 0)
    act_ids = [a["id"] for a in ex.activities_data]

    second = seed_iot101_course()
    assert second["course_id"] == str(cid) and second["created"] is False
    assert sorted(str(e.episode_id) for l in Lesson.query.filter_by(classroom_id=cid) for e in l.episodes) == ep_ids
    assert sorted(str(c.content_id) for c in Content.query.join(Episode).join(Lesson).filter(Lesson.classroom_id == cid)) == content_ids
    ex2, _ = _mission(cid, 0)
    assert ex2.exercise_id == ex.exercise_id and [a["id"] for a in ex2.activities_data] == act_ids
    assert Exercise.query.join(Lesson).filter(Lesson.classroom_id == cid, Lesson.status != "draft").count() == 8


def test_04_uat045_student_completes_chapter_mission(env):
    ex, spec = _mission(env["course_id"], 0)
    c, h = env["c"], env["h"]
    view = c.get(f"{API}/exercises/{ex.exercise_id}", headers=h).get_json()["exercise"]
    assert all("pairs" not in a and "items" not in a for a in view["activities_data"])  # ไม่เห็นเฉลย

    assert c.post(f"{API}/exercises/{ex.exercise_id}/start", headers=h).status_code in (200, 201)
    answers = {}
    for act, a_spec in zip(ex.activities_data, spec["activities"]):
        if act["type"] == "matching":
            answers[act["id"]] = {p["left"]: p["right"] for p in a_spec["pairs"]}
        elif act["type"] == "ordering":
            answers[act["id"]] = list(a_spec["items"])
        else:
            answers[act["id"]] = "ปัญหา: ต้นไม้เหี่ยว ต้องรู้ความชื้นในดินและอุณหภูมิ เพื่อรดน้ำให้ทันเวลา"
    res = c.post(f"{API}/exercises/{ex.exercise_id}/submit", headers=h, json={"answers": answers})
    assert res.status_code == 200, res.get_json()
    result = res.get_json()["result"]
    assert float(result["percentage"]) == 100.0 and result["is_passed"] is True

    mission_act = next(a for a in ex.activities_data if a["type"] == "mission")
    mission = Mission.query.filter_by(title=mission_act["title"]).first()
    prog = MissionProgress.query.filter_by(user_id=env["stu"].user_id, mission_id=mission.mission_id).first()
    assert prog is not None and prog.status == "completed"


def test_05_final_mission_locked_until_previous_chapters_done(env):
    ex, _ = _mission(env["course_id"], 7)
    res = env["c"].post(f"{API}/exercises/{ex.exercise_id}/start", headers=env["h"])
    assert res.status_code == 403
