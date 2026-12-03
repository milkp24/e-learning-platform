import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy import JSON
from app.extensions import db

# =====================================================================
# progress.py: Models ความก้าวหน้าการเรียน (Module 4)
# ลำดับความละเอียด: LearningProgress (ระดับคอร์ส) -> LessonProgress (ระดับบท)
#                  -> EpisodeProgress (ระดับตอน / ตำแหน่งวิดีโอ)
# - LearningActivity: เหตุการณ์การเรียนรายครั้ง ใช้คำนวณสถิติและ Streak
# - Skill / UserSkill: ทักษะ และระดับทักษะที่ผู้เรียนปลดล็อกแล้ว
# - LearningSummary: ตัวเลขสรุปการเรียนที่คำนวณไว้แล้ว
# =====================================================================


class LearningProgress(db.Model):
    """Course-level learning progress tracking (Module 4.1)."""

    __tablename__ = "learning_progress"

    progress_id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    course_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("courses.classroom_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    progress_percent = db.Column(
        db.Numeric(5, 2),
        nullable=False,
        default=0.00
    )
    # ความคืบหน้าระดับคอร์ส: in_progress / completed
    status = db.Column(
        db.String(30),
        nullable=False,
        default="in_progress"
    )
    last_accessed_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )
    completed_at = db.Column(
        db.DateTime(timezone=True),
        nullable=True
    )

    __table_args__ = (
        db.UniqueConstraint("user_id", "course_id", name="uq_user_course_progress"),
    )

    user = db.relationship("User", backref=db.backref("course_progresses", lazy="dynamic"))
    course = db.relationship("Classroom", backref=db.backref("user_progresses", lazy="dynamic"))

    def to_dict(self) -> dict:
        return {
            "progress_id": str(self.progress_id),
            "user_id": str(self.user_id),
            "course_id": str(self.course_id),
            "progress_percent": float(self.progress_percent) if self.progress_percent is not None else 0.0,
            "status": self.status,
            "last_accessed_at": self.last_accessed_at.isoformat() if self.last_accessed_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }


class LessonProgress(db.Model):
    """Lesson-level completion status (Module 4.1)."""

    __tablename__ = "lesson_progress"

    id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    lesson_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("lessons.lesson_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    # ความคืบหน้าระดับบท: in_progress / completed
    # บทถัดไปจะปลดล็อกเมื่อบทก่อนหน้าทุกบทเป็น "completed" (lesson_service)
    status = db.Column(
        db.String(30),
        nullable=False,
        default="in_progress"
    )
    completed_at = db.Column(
        db.DateTime(timezone=True),
        nullable=True
    )

    __table_args__ = (
        db.UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson_progress"),
    )

    user = db.relationship("User", backref=db.backref("lesson_progresses", lazy="dynamic"))
    # passive_deletes: ลบบทเรียนแล้วให้ฐานข้อมูลลบความคืบหน้าตาม (ON DELETE CASCADE)
    # เดิม ORM จะพยายามตั้ง lesson_id เป็นค่าว่างจนลบบทเรียนที่มีผู้เรียนเรียนแล้วไม่ได้
    lesson = db.relationship("Lesson", backref=db.backref("user_progresses", lazy="dynamic", passive_deletes=True))

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "user_id": str(self.user_id),
            "lesson_id": str(self.lesson_id),
            "status": self.status,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }


class EpisodeProgress(db.Model):
    """Episode-level playback tracking (Module 4.1)."""

    __tablename__ = "episode_progress"

    id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    episode_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("episodes.episode_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    watched_seconds = db.Column(
        db.Integer,
        nullable=False,
        default=0
    )
    is_completed = db.Column(
        db.Boolean,
        nullable=False,
        default=False
    )
    completed_at = db.Column(
        db.DateTime(timezone=True),
        nullable=True
    )

    __table_args__ = (
        db.UniqueConstraint("user_id", "episode_id", name="uq_user_episode_progress"),
    )

    user = db.relationship("User", backref=db.backref("episode_progresses", lazy="dynamic"))
    episode = db.relationship("Episode", backref=db.backref("user_progresses", lazy="dynamic", passive_deletes=True))

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "user_id": str(self.user_id),
            "episode_id": str(self.episode_id),
            "watched_seconds": self.watched_seconds,
            "is_completed": self.is_completed,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }


class ContentProgress(db.Model):
    """ความคืบหน้าการดูวิดีโอรายคลิป (ข้อ 25) ต่อผู้เรียน 1 คน
    - max_percent: เปอร์เซ็นต์สูงสุดที่เคยดูถึง (ไม่ลดลงเมื่อย้อนดูใหม่)
    - ปุ่ม "เรียนจบแล้ว" (ข้อ 24) กดได้เมื่อทุกวิดีโอในบทดูถึง VIDEO_COMPLETE_PERCENT
    """

    __tablename__ = "content_progress"

    id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    content_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("contents.content_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    position_seconds = db.Column(db.Float, nullable=False, default=0)
    duration_seconds = db.Column(db.Float, nullable=True)
    max_percent = db.Column(db.Integer, nullable=False, default=0)
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        db.UniqueConstraint("user_id", "content_id", name="uq_user_content_progress"),
    )

    def to_dict(self) -> dict:
        return {
            "content_id": str(self.content_id),
            "position_seconds": self.position_seconds or 0,
            "duration_seconds": self.duration_seconds,
            "percent": self.max_percent or 0,
        }



class ContentCheckAnswer(db.Model):
    """คำตอบคำถามแทรกในบทเรียน (Content ชนิด "check") ต่อผู้เรียน 1 คน 1 ข้อ
    - ตอบซ้ำได้ไม่จำกัด อัปเดตแถวเดิม (attempts, is_correct, last_answer)
    - first_is_correct: ตอบถูกตั้งแต่ครั้งแรกหรือไม่ ไว้ดูว่าข้อไหนผู้เรียนเข้าใจผิดเยอะ
    - ปุ่ม "เรียนจบแล้ว" กดได้เมื่อตอบคำถามแทรกในบทครบทุกข้อ (ไม่ต้องตอบถูก)
    """

    __tablename__ = "content_check_answers"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    content_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("contents.content_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    attempts = db.Column(db.Integer, nullable=False, default=1)
    first_is_correct = db.Column(db.Boolean, nullable=False, default=False)
    is_correct = db.Column(db.Boolean, nullable=False, default=False)
    last_answer = db.Column(JSON, nullable=True)
    first_answered_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )
    last_answered_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        db.UniqueConstraint("user_id", "content_id", name="uq_user_content_check"),
    )

class LessonQuizWaiver(db.Model):
    """ผู้สอนปลดล็อกให้ผู้เรียนรายคน: ไม่ต้องสอบแบบทดสอบท้ายบทของ lesson_id ให้ผ่าน
    ก็เข้าบทถัดไปได้ (ยังต้องกด "เรียนจบแล้ว" บทนั้นตามปกติ) ใช้กับคอร์สที่ require_quiz_pass
    """

    __tablename__ = "lesson_quiz_waivers"

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    lesson_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("lessons.lesson_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    granted_by = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True
    )
    reason = db.Column(db.String(500), nullable=True)
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        db.UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson_quiz_waiver"),
    )


class LearningActivity(db.Model):
    """Activity event stream for analytics and streak calculation (Module 4.1)."""

    __tablename__ = "learning_activities"

    activity_id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    activity_type = db.Column(
        db.String(50),
        nullable=False
    )
    activity_data = db.Column(
        JSON,
        nullable=True
    )
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    user = db.relationship("User", backref=db.backref("learning_activities", lazy="dynamic"))

    def to_dict(self) -> dict:
        return {
            "activity_id": str(self.activity_id),
            "user_id": str(self.user_id),
            "activity_type": self.activity_type,
            "activity_data": self.activity_data,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Skill(db.Model):
    """Skill taxonomy dictionary (Module 4.2)."""

    __tablename__ = "skills"

    skill_id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    name = db.Column(
        db.String(100),
        unique=True,
        nullable=False,
        index=True
    )
    description = db.Column(
        db.Text,
        nullable=True
    )
    category = db.Column(
        db.String(50),
        nullable=True
    )
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    def to_dict(self) -> dict:
        return {
            "skill_id": str(self.skill_id),
            "name": self.name,
            "description": self.description,
            "category": self.category,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class UserSkill(db.Model):
    """Student skill unlock levels (Module 4.2)."""

    __tablename__ = "user_skills"

    id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    skill_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("skills.skill_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    level = db.Column(
        db.Integer,
        nullable=False,
        default=1
    )
    is_unlocked = db.Column(
        db.Boolean,
        nullable=False,
        default=True
    )
    unlocked_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        db.UniqueConstraint("user_id", "skill_id", name="uq_user_skill"),
    )

    user = db.relationship("User", backref=db.backref("user_skills", lazy="dynamic"))
    skill = db.relationship("Skill", backref=db.backref("user_skills", lazy="dynamic"))

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "user_id": str(self.user_id),
            "skill_id": str(self.skill_id),
            "skill_name": self.skill.name if self.skill else None,
            "level": self.level,
            "is_unlocked": self.is_unlocked,
            "unlocked_at": self.unlocked_at.isoformat() if self.unlocked_at else None,
        }


class LearningSummary(db.Model):
    """Aggregated learning metrics and summary (Module 4.3)."""

    __tablename__ = "learning_summaries"

    summary_id = db.Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )
    total_courses_enrolled = db.Column(
        db.Integer,
        nullable=False,
        default=0
    )
    total_courses_completed = db.Column(
        db.Integer,
        nullable=False,
        default=0
    )
    total_learning_time_minutes = db.Column(
        db.Integer,
        nullable=False,
        default=0
    )
    total_xp_earned = db.Column(
        db.Integer,
        nullable=False,
        default=0
    )
    summary_data = db.Column(
        JSON,
        nullable=True
    )
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    user = db.relationship("User", backref=db.backref("learning_summary", uselist=False))

    def to_dict(self) -> dict:
        return {
            "summary_id": str(self.summary_id),
            "user_id": str(self.user_id),
            "total_courses_enrolled": self.total_courses_enrolled,
            "total_courses_completed": self.total_courses_completed,
            "total_learning_time_minutes": self.total_learning_time_minutes,
            "total_xp_earned": self.total_xp_earned,
            "summary_data": self.summary_data,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
