# =====================================================================
# test_phase2_user_status_item23.py
# Phase 2 ข้อ 23: รวมกติกาเปลี่ยนสถานะบัญชีของ 2 endpoint ให้เป็นชุดเดียว
#   PUT   /api/v1/admin/users/<id>/status   (endpoint หลัก)
#   PATCH /api/v1/admin/users/<id>          (แก้ข้อมูลผู้ใช้ ส่ง status มาได้ด้วย)
# - ทั้งสองทางต้องมีสิทธิ์ users.suspend ("ระงับบัญชี") และใช้ข้อความ error เดียวกัน
# - ห้ามระงับบัญชีตัวเอง / สถานะผิดได้ 400 / บันทึก Audit Log USER_STATUS_CHANGED
# =====================================================================
import uuid

import pytest
from flask_jwt_extended import create_access_token

from app import create_app
from app.config import TestingPostgresConfig
from app.extensions import db, limiter
from app.models.admin import AuditLog
from app.models.role import Permission, Role, UserPermissionOverride, seed_default_roles
from app.models.user import User, UserProfile

API = "/api/v1/admin/users"


def _user(email, role):
    u = User(email=email, status="active")
    u.set_password("Password123")
    db.session.add(u)
    db.session.flush()
    db.session.add(UserProfile(user_id=u.user_id, display_name=email.split("@")[0]))
    u.roles = [Role.query.filter_by(role_name=role).first()]
    return u


@pytest.fixture(scope="module")
def env():
    app = create_app(TestingPostgresConfig)
    limiter.enabled = False
    with app.app_context():
        seed_default_roles()
        tag = uuid.uuid4().hex[:6]
        admin = _user(f"i23_admin_{tag}@test.com", "admin")
        student = _user(f"i23_student_{tag}@test.com", "student")
        db.session.commit()
        h = {"Authorization": f"Bearer {create_access_token(identity=str(admin.user_id))}"}
        yield {"c": app.test_client(), "h": h, "admin": admin, "student": student}


def test_01_put_status_changes_and_logs(env):
    sid = env["student"].user_id
    res = env["c"].put(f"{API}/{sid}/status", headers=env["h"], json={"status": "suspended"})
    assert res.status_code == 200, res.get_json()
    assert res.get_json()["user"]["status"] == "suspended"
    assert "ระงับ" in res.get_json()["message"]
    log = AuditLog.query.filter_by(action="USER_STATUS_CHANGED", entity_id=sid).order_by(AuditLog.created_at.desc()).first()
    assert log is not None
    assert log.details["from"] == "ใช้งานได้" and log.details["to"] == "ระงับ"


def test_02_both_endpoints_share_validation(env):
    sid = env["student"].user_id
    put = env["c"].put(f"{API}/{sid}/status", headers=env["h"], json={"status": "banned"})
    patch = env["c"].patch(f"{API}/{sid}", headers=env["h"], json={"status": "banned"})
    assert put.status_code == patch.status_code == 400
    assert put.get_json()["message"] == patch.get_json()["message"]


def test_03_cannot_suspend_self_on_either_endpoint(env):
    aid = env["admin"].user_id
    put = env["c"].put(f"{API}/{aid}/status", headers=env["h"], json={"status": "suspended"})
    patch = env["c"].patch(f"{API}/{aid}", headers=env["h"], json={"status": "suspended"})
    assert put.status_code == patch.status_code == 403
    assert put.get_json()["message"] == patch.get_json()["message"]


def test_04_requires_users_suspend_permission(env):
    """ถอดสิทธิ์ "ระงับบัญชี" ออกจากผู้ใช้คนนี้ (override รายคน) แล้วทั้งสองทางต้องได้ 403"""
    admin = env["admin"]
    perm = Permission.query.filter_by(permission_name="users.suspend").first()
    override = UserPermissionOverride(user_id=admin.user_id, permission_id=perm.permission_id, granted=False)
    db.session.add(override)
    db.session.commit()
    try:
        sid = env["student"].user_id
        put = env["c"].put(f"{API}/{sid}/status", headers=env["h"], json={"status": "active"})
        patch = env["c"].patch(f"{API}/{sid}", headers=env["h"], json={"status": "active"})
        assert put.status_code == patch.status_code == 403
        # แก้ข้อมูลอื่นที่ไม่ใช่สถานะยังทำได้ตามสิทธิ์ users.edit
        ok = env["c"].patch(f"{API}/{sid}", headers=env["h"], json={"display_name": "ชื่อใหม่ ข้อสาม"})
        assert ok.status_code == 200, ok.get_json()
    finally:
        db.session.delete(override)
        db.session.commit()
