# สคริปต์ตรวจกับเซิร์ฟเวอร์ที่รันอยู่ (ย้ายออกจาก `tests/` — Phase 2 ข้อ 24)

สคริปต์ในโฟลเดอร์นี้ยิงคำขอไปที่ `http://127.0.0.1:5000` จริง ไม่ใช่เทสต์อัตโนมัติ
เดิมอยู่ใน `backend/tests/` ชื่อ `test_*.py` ทำให้ `pytest` ล้มทุกครั้งที่ไม่ได้เปิดเซิร์ฟเวอร์
จึงย้ายมาไว้ที่นี่และเปลี่ยนชื่อเป็น `check_*.py` เพื่อให้ `pytest` ไม่เก็บไปรัน

> ⚠️ **คำเตือน:** หลายสคริปต์ต่อฐานข้อมูลผ่าน `create_app()` โดยตรง และ **รีเซ็ตหรือเปลี่ยนรหัสผ่าน**
> ของบัญชีอย่าง `superadmin@test.com`, `newuser@test.com` ถ้ารันตอนที่ `.env` ชี้ไปที่ฐานข้อมูลที่ใช้งานจริง
> (`elearning_db`) รหัสผ่านในฐานข้อมูลนั้นจะเปลี่ยนตามไปด้วย
> ให้รันเฉพาะกับฐานข้อมูลสำหรับทดสอบ หรือสำรองข้อมูลก่อน

| สคริปต์ | ตรวจอะไร | ครอบคลุมแล้วในเทสต์อัตโนมัติ |
|---|---|---|
| `check_login_uat011_012.py` | เข้าสู่ระบบ / รหัสผิด | `test_register_and_regression.py`, `test_phase2_audit_log.py` |
| `check_logout_uat013.py` | ออกจากระบบ token ใช้ต่อไม่ได้ | `test_phase1_features.py` |
| `check_jwt_uat014.py` | JWT / refresh token | `test_token_and_admin_password_items_6_8.py` |
| `check_session_timeout_uat015.py` | หมดเวลา session | `test_phase1_features.py` (ตั้งค่า timeout) |
| `check_change_password.py` | เปลี่ยนรหัสผ่าน | — |
| `check_uat021_upload.py` | อัปโหลดไฟล์ | `test_upload_validation_and_errors_items_23_39.py` |
| `check_uat024_profile.py` | แก้ไขโปรไฟล์ | `test_admin_user_update.py` |
| `check_regression_runner.py` | regression หลายเรื่องรวมกัน | หลายไฟล์ |

## วิธีรัน
```
# หน้าต่างที่ 1: เปิดเซิร์ฟเวอร์ (ชี้ไปที่ฐานข้อมูลทดสอบ)
cd backend && flask run
# หน้าต่างที่ 2
cd backend && python scripts/live_server_checks/check_login_uat011_012.py
```
