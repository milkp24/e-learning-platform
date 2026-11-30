import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from app.extensions import db

# =====================================================================
# course_access.py: สิทธิ์เข้าถึงคอร์สตามโรงเรียน / ระดับชั้น / รายบุคคล (Phase 2)
#
# ลำดับการตรวจสิทธิ์ (ดู CourseAccessService.has_school_access)
#   1. ถูก "ยกเว้น" ในคอร์สนี้ (CourseUserOverride.type = exclude)  -> เข้าไม่ได้
#   2. ถูก "เพิ่มรายคน" (type = include) หรือผู้สอน/Admin เพิ่มเข้าคอร์สแล้ว -> เข้าได้
#   3. Classroom.school_access_mode
#        all      = ทุกโรงเรียน (จำกัดชั้นได้ด้วย Classroom.all_grades)
#        selected = เฉพาะโรงเรียนใน CourseSchoolAccess (แต่ละแห่งจำกัดชั้นได้)
#
# grades: list ของชื่อระดับชั้น เช่น ["ม.4", "ม.5"]  /  None = ทุกชั้นปี
# ระดับชั้นของผู้เรียนมาจาก students.grade_level และ classrooms.grade_level
# (ห้องเรียนของโรงเรียนที่นักเรียนอยู่) นักเรียนอยู่หลายห้องได้ ตรงชั้นใดชั้นหนึ่งก็พอ
# =====================================================================

SCHOOL_ACCESS_ALL = "all"
SCHOOL_ACCESS_SELECTED = "selected"
SCHOOL_ACCESS_MODES = (SCHOOL_ACCESS_ALL, SCHOOL_ACCESS_SELECTED)

OVERRIDE_INCLUDE = "include"
OVERRIDE_EXCLUDE = "exclude"
OVERRIDE_TYPES = (OVERRIDE_INCLUDE, OVERRIDE_EXCLUDE)

COURSE_ROLE_STUDENT = "student"
COURSE_ROLE_INSTRUCTOR = "instructor"
COURSE_ROLES = (COURSE_ROLE_STUDENT, COURSE_ROLE_INSTRUCTOR)


class CourseSchoolAccess(db.Model):
    """โรงเรียนที่ได้รับสิทธิ์เข้าคอร์ส (ใช้เมื่อคอร์สตั้งเป็น selected)
    1 แถว = 1 คอร์ส x 1 โรงเรียน การแก้ไขโรงเรียนหนึ่งจึงไม่กระทบโรงเรียนอื่น
    """

    __tablename__ = "course_school_access"

    course_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("courses.classroom_id", ondelete="CASCADE"),
        primary_key=True,
    )
    school_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("schools.school_id", ondelete="CASCADE"),
        primary_key=True,
        index=True,
    )
    # None = ทุกชั้นปี
    grades = db.Column(db.JSON, nullable=True)
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    school = db.relationship("School")

    def to_dict(self) -> dict:
        return {
            "school_id": str(self.school_id),
            "school_name": self.school.name if self.school else None,
            "school_code": self.school.code if self.school else None,
            "school_status": self.school.status if self.school else None,
            "grades": list(self.grades) if self.grades else None,
        }


class CourseUserOverride(db.Model):
    """สิทธิ์รายบุคคลของคอร์ส: เพิ่มรายคน (include) หรือ ยกเว้น (exclude)
    1 คนมีได้ 1 สถานะต่อคอร์ส
    """

    __tablename__ = "course_user_overrides"

    course_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("courses.classroom_id", ondelete="CASCADE"),
        primary_key=True,
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        primary_key=True,
        index=True,
    )
    type = db.Column(db.String(20), nullable=False)
    course_role = db.Column(db.String(20), nullable=False, default=COURSE_ROLE_STUDENT)
    created_by = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    user = db.relationship("User", foreign_keys=[user_id])

    def to_dict(self) -> dict:
        return {
            "user_id": str(self.user_id),
            "type": self.type,
            "course_role": self.course_role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
