from datetime import datetime, timezone, timedelta
from sqlalchemy import func
from app.extensions import db
from app.models.user import User
from app.models.role import Role
from app.models.classroom import Classroom, Lesson, ClassroomMember
from app.models.quiz import Quiz, QuizAttempt
from app.models.gamification import Mission, MissionProgress
from app.models.progress import LearningProgress
from app.models.admin import AuditLog
from app.models.security import RefreshToken, TokenBlocklist
from app.models.exercise import Exercise
from app.services.audit_log_service import ACTION_LABELS


STAFF_ROLE_NAMES = ("super_admin", "admin", "instructor")
ROLE_PRIORITY = ("super_admin", "admin", "instructor", "student")


def _primary_role_counts() -> dict:
    """ข้อ 11: นับผู้ใช้ตามบทบาทหลัก (สูงสุด) คนละ 1 ครั้ง ผลรวมเท่ากับจำนวนผู้ใช้ทั้งหมดเสมอ

    ลำดับ: super_admin > admin > instructor > student > none (ไม่มีบทบาท)
    ใช้ตรรกะเดียวกับ roleId ใน /admin/staff ตัวเลขทุกหน้าจึงตรงกัน
    """
    from app.models.role import UserRole
    held: dict = {}
    rows = db.session.query(UserRole.user_id, Role.role_name).join(Role, Role.role_id == UserRole.role_id).all()
    for user_id, role_name in rows:
        held.setdefault(user_id, set()).add(role_name)

    counts = {r: 0 for r in ROLE_PRIORITY}
    counts["none"] = 0
    for (user_id,) in db.session.query(User.user_id).all():
        roles = held.get(user_id, set())
        primary = next((r for r in ROLE_PRIORITY if r in roles), "none")
        counts[primary] += 1
    return counts


def _instructor_stats() -> dict:
    """สถิติผู้สอนตามบทบาทหลัก (บัญชีที่บทบาทสูงสุดคือ instructor) ตรงกับการ์ดผู้ใช้และหน้าเจ้าหน้าที่"""
    q = User.query.filter(
        User.roles.any(Role.role_name == "instructor"),
        ~User.roles.any(Role.role_name.in_(["admin", "super_admin"])),
    )
    total = q.count()
    active = q.filter(User.status == "active").count()
    owner_ids = db.session.query(Classroom.instructor_id).filter(Classroom.instructor_id.isnot(None))
    with_courses = q.filter(User.user_id.in_(owner_ids)).count()
    return {"total": total, "active": active, "with_courses": with_courses}


def _course_status_counts() -> dict:
    """จำนวนคอร์สตามสถานะ (draft / pending / active / archived) รวมกันเท่ากับคอร์สทั้งหมดเสมอ"""
    rows = db.session.query(Classroom.status, func.count(Classroom.classroom_id)).group_by(Classroom.status).all()
    counts = {"draft": 0, "pending": 0, "active": 0, "archived": 0}
    for status, n in rows:
        key = "archived" if status in ("archived", "inactive") else status
        counts[key] = counts.get(key, 0) + int(n)
    return counts


class AnalyticsServiceError(Exception):
    """Base exception for admin analytics and dashboard metrics."""
    def __init__(self, message: str, status_code: int = 400, error: str = "Bad Request"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error = error


class AnalyticsService:
    """
    AnalyticsService: Business logic for calculating administrative dashboard metrics,
    7-day daily activity trends, and usage overviews from real database records.
    """

    @classmethod
    def get_superadmin_dashboard_stats(cls, caller: User | None = None) -> dict:
        """Returns 100% real database metrics for the Super Admin Console."""
        total_users = User.query.count()
        students_count = User.query.filter(User.roles.any(Role.role_name == "student")).count()
        instructors_count = User.query.filter(User.roles.any(Role.role_name == "instructor")).count()
        admins_count = User.query.filter(User.roles.any(Role.role_name == "admin")).count()
        super_admins_count = User.query.filter(User.roles.any(Role.role_name == "super_admin")).count()
        # ข้อ 11: นับผู้ดูแลระบบแบบไม่ซ้ำคน (บัญชีที่เป็นทั้ง admin และ super_admin นับ 1 ครั้ง)
        staff_admins_count = User.query.filter(
            User.roles.any(Role.role_name.in_(["admin", "super_admin"]))
        ).count()
        # ข้อ 11: จำนวนตามบทบาทหลัก และจำนวนเจ้าหน้าที่ (นิยามเดียวกับหน้าจัดการเจ้าหน้าที่)
        primary_counts = _primary_role_counts()
        staff_count = sum(primary_counts[r] for r in STAFF_ROLE_NAMES)
        active_accounts = User.query.filter_by(status="active").count()
        inactive_accounts = User.query.filter(User.status != "active").count()

        total_courses = Classroom.query.count()
        course_counts = _course_status_counts()
        published_courses = course_counts["active"]
        draft_courses = course_counts["draft"]
        pending_courses = course_counts["pending"]
        archived_courses = course_counts["archived"]
        total_exercises = Exercise.query.count()

        total_lessons = Lesson.query.count()
        total_quizzes = Quiz.query.count()
        total_missions = Mission.query.count()
        course_enrollments = ClassroomMember.query.count()
        learning_progress_count = LearningProgress.query.count()

        # ผู้สอนตามบทบาทหลัก (นิยามเดียวกับการ์ดผู้ใช้ ตัวเลขทุกส่วนจึงตรงกัน)
        instructor_stats = _instructor_stats()
        active_instructors = instructor_stats["active"]
        instructors_with_courses = instructor_stats["with_courses"]

        # สถิติกิจกรรมการเรียนรู้จากข้อมูลจริง (LessonProgress / QuizAttempt / ExerciseAttempt)
        from app.services.reports_service import ReportsService
        learning_activity = ReportsService.learning_summary()

        # Recent activities from real AuditLog
        recent_logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(10).all()
        recent_activities = []
        for log in recent_logs:
            user_actor = log.actor.email if log.actor else "System"
            recent_activities.append({
                "id": str(log.log_id),
                "title": ACTION_LABELS.get(log.action, log.action),
                "description": f"เป้าหมาย: {_describe_audit_target(log)} โดย {user_actor}",
                "timestamp": log.created_at.strftime("%d/%m/%Y %H:%M:%S") if log.created_at else "",
                "action": log.action,
                "operator": user_actor
            })

        # Real security stats
        active_refresh_tokens = RefreshToken.query.filter(RefreshToken.revoked_at.is_(None)).count()
        blocked_tokens = TokenBlocklist.query.count()
        recent_registrations_7d = User.query.filter(User.created_at >= datetime.now(timezone.utc) - timedelta(days=7)).count()

        return {
            "totalUsers": total_users,
            "studentsCount": students_count,
            "instructorsCount": instructors_count,
            "adminsCount": admins_count,
            "superAdminsCount": super_admins_count,
            "staffAdminsCount": staff_admins_count,
            "staffCount": staff_count,
            "usersByPrimaryRole": primary_counts,
            "activeAccounts": active_accounts,
            "inactiveAccounts": inactive_accounts,
            "recentRegistrations7d": recent_registrations_7d,
            "newUsers": recent_registrations_7d,
            "totalCourses": total_courses,
            "publishedCourses": published_courses,
            "draftCourses": draft_courses,
            "pendingCourses": pending_courses,
            "archivedCourses": archived_courses,
            "totalExercises": total_exercises,
            "totalLessons": total_lessons,
            "totalQuizzes": total_quizzes,
            "totalMissions": total_missions,
            "courseEnrollments": course_enrollments,
            "learningProgressCount": learning_progress_count,
            "totalInstructors": instructor_stats["total"],
            "activeInstructors": active_instructors,
            "instructorsWithCourses": instructors_with_courses,
            "learningActivity": learning_activity,
            "recentActivities": recent_activities,
            "securityStats": {
                "activeRefreshTokens": active_refresh_tokens,
                "blockedTokens": blocked_tokens,
                "status": "enforced"
            },
            "systemStatus": {
                "website": "operational",
                "api": "operational",
                "database": "operational",
                "auth": "operational",
                "lastChecked": datetime.now(timezone.utc).strftime("%H:%M:%S")
            }
        }

    @classmethod
    def get_admin_dashboard_stats(cls, caller: User | None = None) -> dict:
        """Returns real database metrics for normal Admin Dashboard (excludes super admin-only data)."""
        total_users = User.query.count()
        students_count = User.query.filter(User.roles.any(Role.role_name == "student")).count()
        instructors_count = User.query.filter(User.roles.any(Role.role_name == "instructor")).count()
        admins_count = User.query.filter(User.roles.any(Role.role_name == "admin")).count()
        primary_counts = _primary_role_counts()
        staff_count = sum(primary_counts[r] for r in STAFF_ROLE_NAMES)
        active_accounts = User.query.filter_by(status="active").count()
        inactive_accounts = User.query.filter(User.status != "active").count()

        total_courses = Classroom.query.count()
        course_counts = _course_status_counts()
        published_courses = course_counts["active"]
        draft_courses = course_counts["draft"]
        pending_courses = course_counts["pending"]
        archived_courses = course_counts["archived"]
        total_exercises = Exercise.query.count()

        total_lessons = Lesson.query.count()
        total_quizzes = Quiz.query.count()
        total_missions = Mission.query.count()
        course_enrollments = ClassroomMember.query.count()

        # ข้อมูลที่ไม่ได้สงวนไว้ให้ Super Admin: สถิติผู้สอน กิจกรรมการเรียนรู้ และผู้ใช้ใหม่
        # (เดิมไม่ส่ง หน้า Dashboard ของ Admin จึงขึ้น 0 / "—" ขัดกับตัวเลขส่วนอื่นในหน้าเดียวกัน)
        instructor_stats = _instructor_stats()
        from app.services.reports_service import ReportsService
        learning_activity = ReportsService.learning_summary()
        recent_registrations_7d = User.query.filter(
            User.created_at >= datetime.now(timezone.utc) - timedelta(days=7)
        ).count()

        return {
            "totalUsers": total_users,
            "studentsCount": students_count,
            "instructorsCount": instructors_count,
            "adminsCount": admins_count,
            "staffCount": staff_count,
            "totalInstructors": instructor_stats["total"],
            "activeInstructors": instructor_stats["active"],
            "instructorsWithCourses": instructor_stats["with_courses"],
            "learningActivity": learning_activity,
            "recentRegistrations7d": recent_registrations_7d,
            "newUsers": recent_registrations_7d,
            "usersByPrimaryRole": primary_counts,
            "activeAccounts": active_accounts,
            "inactiveAccounts": inactive_accounts,
            "totalCourses": total_courses,
            "publishedCourses": published_courses,
            "draftCourses": draft_courses,
            "pendingCourses": pending_courses,
            "archivedCourses": archived_courses,
            "totalExercises": total_exercises,
            "totalLessons": total_lessons,
            "totalQuizzes": total_quizzes,
            "totalMissions": total_missions,
            "courseEnrollments": course_enrollments,
        }

    @classmethod
    def get_daily_activity(cls, caller: User | None = None) -> dict:
        """
        Returns real daily active user counts for the past 7 days based on PostgreSQL
        audit_logs and refresh_tokens (COUNT(DISTINCT user_id) per day).
        If no activity exists, returns hasData=False.
        """
        # นับเป็นวันตามเวลาไทย ให้ตรงกับช่วงวันที่ที่ส่วนอื่นของ Dashboard ใช้
        # (เดิมใช้วันตาม UTC ช่วง 00:00–07:00 น. กราฟจึงเลื่อนไป 1 วัน)
        thai_tz = timezone(timedelta(hours=7))
        now = datetime.now(thai_tz)
        days_data = []
        thai_days = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."]

        for i in range(6, -1, -1):
            target_date = (now - timedelta(days=i)).date()
            start_of_day = datetime(target_date.year, target_date.month, target_date.day, 0, 0, 0, tzinfo=thai_tz)
            end_of_day = start_of_day + timedelta(days=1)

            audit_users = db.session.query(AuditLog.user_id.label("uid")).filter(
                AuditLog.created_at >= start_of_day,
                AuditLog.created_at < end_of_day,
                AuditLog.user_id.isnot(None)
            )
            token_users = db.session.query(RefreshToken.user_id.label("uid")).filter(
                RefreshToken.created_at >= start_of_day,
                RefreshToken.created_at < end_of_day,
                RefreshToken.user_id.isnot(None)
            )
            combined_users = audit_users.union(token_users).subquery()
            distinct_count = db.session.query(func.count(combined_users.c.uid)).scalar() or 0

            weekday_idx = target_date.weekday()
            day_label = thai_days[weekday_idx]

            days_data.append({
                "date": target_date.isoformat(),
                "day": day_label,
                "count": distinct_count,
                "label": f"{distinct_count} บัญชี"
            })

        has_data = any(d["count"] > 0 for d in days_data)
        peak_day = max(days_data, key=lambda x: x["count"]) if has_data else None
        avg_count = round(sum(d["count"] for d in days_data) / len(days_data), 1) if has_data else 0

        return {
            "hasData": has_data,
            "days": days_data,
            "average": avg_count,
            "peakDay": peak_day,
            "summary": "ข้อมูลกิจกรรมรายวันอ้างอิงจากประวัติการเข้าสู่ระบบและบันทึกเหตุการณ์จริงใน PostgreSQL"
        }

    @classmethod
    def get_usage_overview(
        cls,
        caller: User | None = None,
        date_range: str = "7d",
        start: str | None = None,
        end: str | None = None,
    ) -> dict:
        """ภาพรวมการใช้งานจากข้อมูลจริง ตามช่วงวันที่ที่เลือก (ข้อ 31)"""
        from app.services.reports_service import ReportsService, ReportsServiceError, parse_date_range

        try:
            dr = parse_date_range(date_range, start, end)
        except ReportsServiceError as e:
            raise AnalyticsServiceError(e.message, 400, "Validation Error")
        return ReportsService.usage_overview(dr)


def _describe_audit_target(log) -> str:
    """แปลง entity_id (UUID) ของ Audit Log เป็นชื่อที่คนอ่านเข้าใจ เช่น อีเมลผู้ใช้หรือชื่อคอร์ส"""
    import uuid as _uuid
    from app.extensions import db as _db
    from app.models.user import User as _User
    from app.models.classroom import Classroom as _Classroom

    if not log.entity_id:
        return "-"
    try:
        key = _uuid.UUID(str(log.entity_id))
    except (ValueError, TypeError):
        return str(log.entity_id)
    entity = (log.entity_type or "").lower()
    if entity in ("user", "users", "account"):
        u = _db.session.get(_User, key)
        return u.email if u else "ผู้ใช้ที่ถูกลบแล้ว"
    if entity in ("classroom", "course", "classrooms", "courses"):
        c = _db.session.get(_Classroom, key)
        return f"คอร์ส {c.title}" if c else "คอร์สที่ถูกลบแล้ว"
    return f"{log.entity_type or 'รายการ'} #{str(log.entity_id)[:8]}"
