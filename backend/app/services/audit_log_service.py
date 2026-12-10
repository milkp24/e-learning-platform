# =====================================================================
# audit_log_service.py — ค้นหา/กรอง/ส่งออก Audit Log (Module 9.11, Phase 2 ข้อ 20)
# ตัวกรอง: ผู้ใช้ (ชื่อ/อีเมล), ประเภทกิจกรรม (create/update/delete/login/...),
#          การกระทำ (action), ประเภทข้อมูล (entity_type), ช่วงวันที่ (เวลาไทย)
# คืนทั้งฟิลด์เดิม (operator, action, target, details, timestamp, ip_address) ให้หน้า
# Dashboard และ AuditLogModal เดิมใช้ต่อได้ และฟิลด์ใหม่สำหรับหน้า Audit Log
# =====================================================================
import ast
import csv
import io
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, or_

from app.extensions import db
from app.models.admin import AuditLog
from app.models.user import User, UserProfile


class AuditLogServiceError(Exception):
    """Base exception for audit log domain operations."""
    def __init__(self, message: str, status_code: int = 400, error: str = "Bad Request"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error = error


BANGKOK = timezone(timedelta(hours=7))

# ประเภทกิจกรรม -> รูปแบบชื่อ action ที่จัดอยู่ในประเภทนั้น
CATEGORY_PATTERNS = {
    "login": ["%LOGIN%"],
    "logout": ["%LOGOUT%"],
    "create": ["%CREATED%", "%ADDED%", "%IMPORTED%", "%ASSIGNED%"],
    "update": ["%UPDATED%", "%CHANGED%", "%OVERRIDDEN%", "%PASSWORD_SET%", "%REJECTED%", "%REVOKED%"],
    "delete": ["%DELETED%", "%REMOVED%"],
    "export": ["%EXPORTED%"],
    "security": ["PASSWORD_RESET_%"],
}
CATEGORY_LABELS = {
    "login": "เข้าสู่ระบบ", "logout": "ออกจากระบบ", "create": "สร้าง", "update": "แก้ไข",
    "delete": "ลบ", "export": "ส่งออก", "security": "ความปลอดภัย", "other": "อื่น ๆ",
}

ACTION_LABELS = {
    "USER_LOGIN": "เข้าสู่ระบบ",
    "USER_LOGIN_FAILED": "เข้าสู่ระบบไม่สำเร็จ",
    "USER_LOGOUT": "ออกจากระบบ",
    "PASSWORD_RESET_FAILED": "กรอกรหัสยืนยันตั้งรหัสผ่านใหม่ผิด",
    "PASSWORD_RESET_LOCKED": "ล็อกการตั้งรหัสผ่านใหม่ชั่วคราว",
    "USER_CREATED": "สร้างบัญชีผู้ใช้",
    "USER_STATUS_CHANGED": "เปลี่ยนสถานะบัญชี",
    "USER_UPDATED_BY_ADMIN": "ผู้ดูแลแก้ไขบัญชีผู้ใช้",
    "USER_DELETED_PERMANENT": "ลบบัญชีผู้ใช้",
    "USER_PASSWORD_SET_BY_ADMIN": "ผู้ดูแลตั้งรหัสผ่านให้ผู้ใช้",
    "USER_ROLES_UPDATED": "เปลี่ยนบทบาทผู้ใช้",
    "ADMIN_ROLE_ASSIGNED": "ให้สิทธิ์ Admin",
    "ADMIN_ROLE_REVOKED": "ถอนสิทธิ์ Admin",
    "SUPER_ADMIN_ROLE_ASSIGNED": "ให้สิทธิ์ Super Admin",
    "SUPER_ADMIN_ROLE_CHANGED": "เปลี่ยนสิทธิ์ Super Admin",
    "ROLE_PERMISSIONS_UPDATED": "แก้ไขสิทธิ์ของบทบาท",
    "STAFF_PERMISSIONS_OVERRIDDEN": "กำหนดสิทธิ์เจ้าหน้าที่รายคน",
    "SYSTEM_SETTINGS_UPDATED": "แก้ไขการตั้งค่าระบบ",
    "REPORT_EXPORTED": "ส่งออกรายงาน",
    "CLASSROOM_CREATED": "สร้างคอร์ส",
    "CLASSROOM_UPDATED": "แก้ไขคอร์ส",
    "CLASSROOM_DELETED": "ลบคอร์ส",
    "COURSE_STATUS_CHANGED": "เปลี่ยนสถานะคอร์ส",
    "COURSE_REVIEW_REJECTED": "ไม่อนุมัติคอร์ส",
    "SCHOOL_CREATED": "สร้างโรงเรียน",
    "SCHOOL_UPDATED": "แก้ไขโรงเรียน",
    "SCHOOL_DELETED_PERMANENT": "ลบโรงเรียน",
    "SCHOOL_MEMBER_ADDED": "เพิ่มสมาชิกโรงเรียน",
    "SCHOOL_MEMBER_UPDATED": "แก้ไขสมาชิกโรงเรียน",
    "SCHOOL_MEMBER_REMOVED": "นำสมาชิกออกจากโรงเรียน",
    "SCHOOL_MEMBERS_IMPORTED": "นำเข้าสมาชิกโรงเรียน (CSV)",
    "SCHOOL_MEMBER_CLASSROOMS_UPDATED": "แก้ไขห้องเรียนของสมาชิก",
    "QUIZ_CREATED": "สร้างแบบทดสอบ",
    "QUIZ_UPDATED": "แก้ไขแบบทดสอบ",
    "QUIZ_DELETED": "ลบแบบทดสอบ",
    "QUESTION_CREATED": "เพิ่มคำถาม",
    "QUESTION_UPDATED": "แก้ไขคำถาม",
    "QUESTION_DELETED": "ลบคำถาม",
    "EXERCISE_CREATED": "สร้างแบบฝึกหัด",
    "EXERCISE_UPDATED": "แก้ไขแบบฝึกหัด",
    "EXERCISE_DELETED": "ลบแบบฝึกหัด",
}

ROLE_ORDER = ["super_admin", "admin", "instructor", "student"]
ROLE_LABELS = {"super_admin": "Super Admin", "admin": "Admin", "instructor": "ผู้สอน", "student": "ผู้เรียน"}


def parse_details(raw):
    """คืนรายละเอียดเป็น dict/list เมื่อทำได้

    บันทึกเก่าบางรายการเก็บรายละเอียดเป็นข้อความรูปแบบ dict ของ Python เช่น "{'email': 'a@b.c'}"
    แปลงด้วย ast.literal_eval (อ่านค่าคงที่อย่างเดียว ไม่รันโค้ด) และไม่แก้ข้อมูลในฐานข้อมูล
    """
    if isinstance(raw, (dict, list)) or raw in (None, ""):
        return raw or None
    text = str(raw).strip()
    if text[:1] in ("{", "["):
        try:
            value = ast.literal_eval(text)
            if isinstance(value, (dict, list)):
                return value
        except (ValueError, SyntaxError):
            pass
    return text


def action_category(action: str | None) -> str:
    a = (action or "").upper()
    for cat in ("security", "login", "logout", "delete", "export", "create", "update"):
        for pat in CATEGORY_PATTERNS[cat]:
            core = pat.strip("%")
            if (pat.startswith("%") and core in a) or (not pat.startswith("%") and a.startswith(core)):
                return cat
    return "other"


def _primary_role(user: User | None) -> str | None:
    if not user:
        return None
    names = {r.role_name for r in user.roles}
    return next((r for r in ROLE_ORDER if r in names), None)


def _parse_date(value: str, label: str):
    try:
        return datetime.strptime(value, "%Y-%m-%d").replace(tzinfo=BANGKOK)
    except (TypeError, ValueError):
        raise AuditLogServiceError(f"{label}ต้องเป็นรูปแบบ YYYY-MM-DD", 400)


class AuditLogService:
    """AuditLogService: Business logic for querying and filtering system audit trails."""

    @classmethod
    def _query(cls, search="", action_filter="", category="", user_query="", entity_type="",
               date_from="", date_to=""):
        query = AuditLog.query.outerjoin(User, AuditLog.user_id == User.user_id).outerjoin(
            UserProfile, UserProfile.user_id == User.user_id)

        if action_filter and action_filter != "all":
            query = query.filter(AuditLog.action == action_filter)

        if category and category != "all":
            if category == "other":
                known = [p for pats in CATEGORY_PATTERNS.values() for p in pats]
                for p in known:
                    query = query.filter(~AuditLog.action.like(p))
            elif category in CATEGORY_PATTERNS:
                query = query.filter(or_(*[AuditLog.action.like(p) for p in CATEGORY_PATTERNS[category]]))
                if category == "login":
                    query = query.filter(~AuditLog.action.like("PASSWORD_RESET_%"))
            else:
                raise AuditLogServiceError("ประเภทกิจกรรมไม่ถูกต้อง", 400)

        if user_query:
            like = f"%{user_query.lower()}%"
            query = query.filter(or_(
                func.lower(User.email).like(like),
                func.lower(func.coalesce(UserProfile.display_name, "")).like(like),
            ))

        if entity_type and entity_type != "all":
            query = query.filter(AuditLog.entity_type == entity_type)

        if search:
            like = f"%{search.lower()}%"
            query = query.filter(or_(
                func.lower(AuditLog.action).like(like),
                func.lower(func.coalesce(AuditLog.entity_type, "")).like(like),
                func.lower(func.coalesce(AuditLog.ip_address, "")).like(like),
                func.lower(User.email).like(like),
            ))

        start = _parse_date(date_from, "วันที่เริ่มต้น") if date_from else None
        end = _parse_date(date_to, "วันที่สิ้นสุด") + timedelta(days=1) if date_to else None
        if start and end and start >= end:
            raise AuditLogServiceError("วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด", 400)
        if start:
            query = query.filter(AuditLog.created_at >= start.astimezone(timezone.utc))
        if end:
            query = query.filter(AuditLog.created_at < end.astimezone(timezone.utc))
        return query

    @staticmethod
    def _row(log: AuditLog) -> dict:
        actor = log.actor
        role = _primary_role(actor)
        profile = actor.profile if actor else None
        name = (profile.display_name if profile and profile.display_name else None) or (actor.email if actor else "ระบบ")
        category = action_category(log.action)
        created_local = log.created_at.astimezone(BANGKOK) if log.created_at and log.created_at.tzinfo else log.created_at
        return {
            # ฟิลด์เดิม (Dashboard / AuditLogModal)
            "id": str(log.log_id),
            "operator": actor.email if actor else "System",
            "action": log.action,
            "target": f"{log.entity_type or 'entity'}:{str(log.entity_id) if log.entity_id else ''}",
            "details": str(log.details) if log.details else "",
            "timestamp": log.created_at.strftime("%Y-%m-%d %H:%M:%S") if log.created_at else "",
            "ip_address": log.ip_address or "",
            # ฟิลด์ใหม่ (หน้า Audit Log)
            "user_id": str(log.user_id) if log.user_id else None,
            "user_name": name,
            "user_email": actor.email if actor else None,
            "user_role": role,
            "user_role_label": ROLE_LABELS.get(role, "-") if actor else "ระบบ",
            "category": category,
            "category_label": CATEGORY_LABELS[category],
            "action_label": ACTION_LABELS.get(log.action, log.action),
            "entity_type": log.entity_type,
            "entity_id": str(log.entity_id) if log.entity_id else None,
            "details_data": parse_details(log.details),
            "created_at": created_local.isoformat() if created_local else None,
        }

    @classmethod
    def get_audit_logs(cls, caller: User | None, search: str = "", action_filter: str = "", page: int = 1,
                       per_page: int = 20, category: str = "", user_query: str = "", entity_type: str = "",
                       date_from: str = "", date_to: str = "") -> dict:
        query = cls._query(search, action_filter, category, user_query, entity_type, date_from, date_to)
        total = query.count()
        logs = query.order_by(AuditLog.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()
        return {
            "logs": [cls._row(log) for log in logs],
            "total": total,
            "page": page,
            "per_page": per_page,
            "total_pages": max(1, (total + per_page - 1) // per_page),
        }

    @classmethod
    def get_filter_options(cls) -> dict:
        """ตัวเลือกในตัวกรอง: การกระทำที่มีจริงในระบบ ประเภทกิจกรรม และประเภทข้อมูล"""
        actions = [a for (a,) in db.session.query(AuditLog.action).distinct().all() if a]
        entities = [e for (e,) in db.session.query(AuditLog.entity_type).distinct().all() if e]
        return {
            "categories": [{"value": k, "label": v} for k, v in CATEGORY_LABELS.items()],
            "actions": sorted(
                [{"value": a, "label": ACTION_LABELS.get(a, a), "category": action_category(a)} for a in actions],
                key=lambda x: x["label"],
            ),
            "entity_types": sorted(entities),
        }

    # ป้ายชื่อรายละเอียดใน CSV (ชุดเดียวกับหน้า Audit Log ฝั่งหน้าเว็บ)
    CSV_DETAIL_LABELS = {
        "title": "ชื่อ", "email": "อีเมล", "reason": "สาเหตุ", "fields": "ข้อมูลที่แก้", "changed_fields": "ข้อมูลที่แก้",
        "note": "หมายเหตุ", "question_text": "คำถาม", "question_type": "ประเภทคำถาม", "quiz_title": "แบบทดสอบ",
        "school_name": "โรงเรียน", "status": "สถานะ", "role_name": "บทบาท", "created_email": "บัญชีที่สร้าง",
        "display_name": "ชื่อที่แสดง", "roles": "บทบาท", "target_email": "บัญชีเป้าหมาย", "result": "ผลลัพธ์",
        "course_title": "คอร์ส", "lesson_title": "บทเรียน", "exercise_title": "แบบฝึกหัด", "name": "ชื่อ",
    }
    # รหัสภายในที่ไม่ต้องใส่ในคอลัมน์รายละเอียด (มีคอลัมน์รหัสข้อมูลแยกแล้ว)
    CSV_HIDDEN_KEYS = {"actor_user_id", "target_user_id", "previous_overrides", "new_overrides", "permissions",
                       "quiz_id", "course_id", "lesson_id"}

    @classmethod
    def _csv_details(cls, details) -> str:
        """รายละเอียดแบบอ่านง่าย เช่น "ชื่อ: UAT-051-01" แทนรูปแบบ dict ของ Python"""
        if not details:
            return ""
        if not isinstance(details, dict):
            return str(details)
        parts = []
        for k, v in details.items():
            if k in cls.CSV_HIDDEN_KEYS or v in (None, "", [], {}):
                continue
            if isinstance(v, (list, tuple)):
                v = ", ".join(str(x) for x in v)
            elif isinstance(v, dict):
                v = ", ".join(f"{kk}={vv}" for kk, vv in v.items())
            parts.append(f"{cls.CSV_DETAIL_LABELS.get(k, k)}: {v}")
        return " | ".join(parts)

    @staticmethod
    def _csv_time(log) -> str:
        """เวลาไทยแบบอ่านง่าย 2026-12-10 20:26:04"""
        if not log.created_at:
            return ""
        dt = log.created_at if log.created_at.tzinfo else log.created_at.replace(tzinfo=timezone.utc)
        return dt.astimezone(BANGKOK).strftime("%Y-%m-%d %H:%M:%S")

    @classmethod
    def export_csv(cls, **filters) -> str:
        query = cls._query(**filters)
        logs = query.order_by(AuditLog.created_at.desc()).limit(10000).all()
        out = io.StringIO()
        out.write("﻿")
        w = csv.writer(out)
        w.writerow(["วันที่และเวลา (เวลาไทย)", "ผู้ใช้งาน", "อีเมล", "บทบาท", "ประเภทกิจกรรม", "การกระทำ", "รหัส action",
                    "ประเภทข้อมูล", "รหัสข้อมูล", "IP Address", "รายละเอียด"])
        for log in logs:
            r = cls._row(log)
            w.writerow([cls._csv_time(log), r["user_name"], r["user_email"] or "", r["user_role_label"],
                        r["category_label"], r["action_label"], r["action"], r["entity_type"] or "",
                        r["entity_id"] or "", r["ip_address"], cls._csv_details(parse_details(log.details))])
        return out.getvalue()
