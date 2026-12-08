"""
เก็บข้อมูลก่อน Demo (4 ธ.ค. 2569) — ไม่ลบข้อมูลถาวร ทุกอย่างกู้คืนได้

1. IoT 101: บทที่ไม่อยู่ในหลักสูตร (เช่น "Chapter 0: ปัญหาของเมืองนาวา" ที่ค้างจากข้อมูลเก่า)
   → เปลี่ยนเป็นฉบับร่าง ผู้เรียนจะมองไม่เห็นและไม่ขวางการปลดล็อกบทถัดไป
2. คอร์สทดสอบ (ชื่อขึ้นต้น test, "Real E2E", "Concurrency Hardening", "Architecture Test"
   หรือคอร์สที่ไม่มีบทเรียนเลย) → เปลี่ยนเป็น archived ซ่อนจากผู้เรียนและหน้าแรก
   กู้คืนได้จากหน้าจัดการคอร์ส
ไม่แตะคอร์ส IoT 101 และคอร์สที่มีผู้เรียนลงทะเบียน (ยกเว้นชื่อเข้ารูปแบบคอร์สทดสอบ)
"""
import re

from app.extensions import db
from app.models.classroom import Classroom, ClassroomMember, Lesson
from app.seed_data import iot101_content as content
from app.services.iot101_seed_service import _find_course, pick_course_lesson

TEST_TITLE = re.compile(r"^\s*(test|real e2e|concurrency hardening|architecture test|stability course)", re.IGNORECASE)


def plan_cleanup() -> dict:
    iot = _find_course()
    stray_lessons = []
    if iot:
        seed_titles = {ch["title"] for ch in content.CHAPTERS}
        keep_ids = set()
        for ch in content.CHAPTERS:
            kept = pick_course_lesson(iot.classroom_id, ch["seq"], ch["title"])
            if kept:
                keep_ids.add(kept.lesson_id)
        for lesson in Lesson.query.filter_by(classroom_id=iot.classroom_id).order_by(Lesson.sequence_no).all():
            if lesson.status == "draft" or lesson.lesson_id in keep_ids:
                continue
            # ชื่อไม่อยู่ในหลักสูตร หรือเป็นบทซ้ำลำดับเดียวกับบทที่ใช้จริง
            if lesson.title not in seed_titles or lesson.sequence_no in {ch["seq"] for ch in content.CHAPTERS}:
                stray_lessons.append(lesson)

    test_courses = []
    for c in Classroom.query.filter(Classroom.status != "archived").order_by(Classroom.created_at.asc()).all():
        if iot and c.classroom_id == iot.classroom_id:
            continue
        lesson_count = Lesson.query.filter_by(classroom_id=c.classroom_id).count()
        members = ClassroomMember.query.filter_by(classroom_id=c.classroom_id).count()
        by_name = bool(TEST_TITLE.match(c.title or ""))
        empty = c.status == "active" and lesson_count == 0 and members == 0
        if by_name or empty:
            test_courses.append((c, lesson_count, members, "ชื่อคอร์สทดสอบ" if by_name else "ไม่มีบทเรียนและสมาชิก"))

    instructor_note = None
    if iot:
        inst = iot.instructor
        name = inst.profile.display_name if inst and inst.profile else None
        if not (name and name.strip()):
            instructor_note = f"ผู้สอนของ IoT 101 ({inst.email if inst else 'ไม่มี'}) ไม่มีชื่อที่แสดง หน้าคอร์สจึงขึ้น 'ไม่ระบุ'"
    return {"iot": iot, "stray_lessons": stray_lessons, "test_courses": test_courses, "instructor_note": instructor_note}


def apply_cleanup(plan: dict) -> None:
    for lesson in plan["stray_lessons"]:
        lesson.status = "draft"
    for c, *_ in plan["test_courses"]:
        c.status = "archived"
    db.session.commit()
