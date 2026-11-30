r"""
ตรวจสาเหตุ login 401 แบบอ่านอย่างเดียว (ไม่แก้ข้อมูลใด ๆ)
ใช้งาน:  .\venv\Scripts\python scripts\check_login.py
จะถามอีเมลและรหัสผ่าน (รหัสผ่านไม่แสดงบนจอ และไม่ถูกบันทึกที่ไหน)
"""
import os
import sys
from getpass import getpass
from urllib.parse import urlparse

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import func  # noqa: E402

from app import create_app  # noqa: E402
from app.models.user import User  # noqa: E402

app = create_app()
with app.app_context():
    print("server DB =", urlparse(app.config["SQLALCHEMY_DATABASE_URI"]).path)
    email = input("email: ").strip().lower()
    if not email:
        print("ยังไม่ได้กรอกอีเมล กรุณารันใหม่แล้วพิมพ์อีเมลที่ใช้ login")
        sys.exit(1)
    user = User.query.filter(func.lower(User.email) == email).first()
    if not user:
        print("RESULT: ไม่พบอีเมลนี้ใน DB นี้ -> login ได้ 401")
        sys.exit(0)
    print("found user | status =", user.status, "| roles =", [r.role_name for r in user.roles])
    print("hash scheme =", (user.password_hash or "").split(":")[0] or "(empty)")
    ok = user.check_password(getpass("password (ไม่แสดงบนจอ): "))
    print("RESULT: password", "ถูกต้อง" if ok else "ไม่ตรง -> login ได้ 401")
    if ok and user.status != "active":
        print("NOTE: บัญชีไม่ active -> login จะได้ 403 ไม่ใช่ 401")
