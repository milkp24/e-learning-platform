# =====================================================================
# audit_helper.py — บันทึก Audit Log แบบสั้น (Phase 2 ข้อ 20)
# ใช้: record_audit(user, "QUIZ_CREATED", "quiz", quiz.quiz_id, {"title": quiz.title})
# - เพิ่มลง session เท่านั้น ผู้เรียกเป็นคน commit พร้อมงานหลัก (บันทึกพร้อมกันหรือไม่บันทึกเลย)
# - IP Address เติมอัตโนมัติจาก request (ดู models/admin.py)
# - ห้ามใส่รหัสผ่านหรือข้อมูลลับใน details
# =====================================================================
import uuid

from app.extensions import db
from app.models.admin import AuditLog


def _as_uuid(value):
    if value is None or isinstance(value, uuid.UUID):
        return value
    try:
        return uuid.UUID(str(value))
    except (ValueError, TypeError):
        return None


def record_audit(user, action: str, entity_type: str | None = None, entity_id=None, details: dict | None = None):
    user_id = getattr(user, "user_id", user)
    db.session.add(AuditLog(
        user_id=_as_uuid(user_id),
        action=action,
        entity_type=entity_type,
        entity_id=_as_uuid(entity_id),
        details=details or None,
    ))
