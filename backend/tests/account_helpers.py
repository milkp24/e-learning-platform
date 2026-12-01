# =====================================================================
# account_helpers.py — เตรียมบัญชีที่รู้รหัสผ่านแน่นอนใน test DB (Phase 2 ข้อ 24)
# เทสต์เดิมบางไฟล์ล็อกอินด้วย superadmin@test.com / SuperAdmin@123 ซึ่งต้องมีอยู่ก่อน
# และรหัสผ่านอาจถูกเทสต์อื่นเปลี่ยน ใช้ฟังก์ชันนี้แทนเพื่อให้รันซ้ำได้เสมอ
# (ใช้เฉพาะใน test DB: conftest บังคับ create_app() ให้ต่อ elearning_test_db)
# =====================================================================
from app.extensions import db
from app.models.role import Role
from app.models.user import User, UserProfile


def ensure_user(email: str, password: str, role: str = "super_admin", display_name: str | None = None) -> User:
    """สร้างหรือรีเซ็ตบัญชีให้สถานะใช้งานได้ บทบาทตามที่กำหนด และรหัสผ่านตรงตามที่ส่งมา"""
    user = User.query.filter_by(email=email).first()
    if not user:
        user = User(email=email)
        user.set_password(password)
        db.session.add(user)
        db.session.flush()
        db.session.add(UserProfile(user_id=user.user_id, display_name=display_name or email.split("@")[0]))
    user.status = "active"
    user.set_password(password)
    user.roles = [Role.query.filter_by(role_name=role).first()]
    db.session.commit()
    return user
