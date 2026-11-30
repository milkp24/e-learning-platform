# =====================================================================
# test_staff_permission_count.py
# FB-18: ตัวเลขจำนวนสิทธิ์ต้องถูกต้อง และอัปเดตทันทีหลังเปลี่ยนสิทธิ์
# - บัญชีที่มีหลาย Role: นับสิทธิ์แบบ union (ไม่นับซ้ำ)
# - หลังแก้สิทธิ์ของ Role ผ่าน API ค่า permission_count ใน /admin/staff ต้องเปลี่ยนทันที
# รันกับ elearning_test_db เท่านั้น
#   cd backend
#   .\venv\Scripts\python -m pytest tests/test_staff_permission_count.py -v
# =====================================================================

import unittest

from flask_jwt_extended import create_access_token

from app import create_app
from app.config import TestingPostgresConfig
from app.extensions import db
from app.models.role import Permission, Role, UserPermissionOverride
from app.models.user import User, UserProfile

SUPER_EMAIL = "fb18_superadmin@test.com"
MULTI_EMAIL = "fb18_multirole@test.com"
NEW_STAFF_EMAIL = "item11_newstaff@test.com"


def _ensure_user(email, role_names):
    user = User.query.filter_by(email=email).first()
    if not user:
        user = User(email=email)
        user.set_password("Password123")
        db.session.add(user)
        db.session.flush()
        db.session.add(UserProfile(user_id=user.user_id, display_name=email.split("@")[0]))
    user.status = "active"
    user.roles = [Role.query.filter_by(role_name=n).first() for n in role_names]
    return user


class TestStaffPermissionCount(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(config_class=TestingPostgresConfig)
        cls.client = cls.app.test_client()
        with cls.app.app_context():
            sa = _ensure_user(SUPER_EMAIL, ["super_admin"])
            mu = _ensure_user(MULTI_EMAIL, ["admin", "instructor"])
            db.session.commit()
            cls.multi_id = str(mu.user_id)
            cls.headers = {"Authorization": f"Bearer {create_access_token(identity=str(sa.user_id))}"}
            instructor = Role.query.filter_by(role_name="instructor").first()
            cls.original_instructor_perms = [p.permission_name for p in instructor.permissions.all()]

    @classmethod
    def tearDownClass(cls):
        with cls.app.app_context():
            UserPermissionOverride.query.filter_by(user_id=cls.multi_id).delete()
            created = User.query.filter_by(email=NEW_STAFF_EMAIL).first()
            if created:
                db.session.delete(created)
            db.session.commit()
        # คืนค่าสิทธิ์เดิมของ instructor
        cls.client.put(
            "/api/v1/roles/instructor/permissions",
            json={"permissions": cls.original_instructor_perms},
            headers=cls.headers,
        )

    def _staff_entry(self):
        res = self.client.get("/api/v1/admin/staff", headers=self.headers)
        self.assertEqual(res.status_code, 200, res.get_json())
        data = res.get_json()
        entry = next(s for s in data["staff"] if s["id"] == self.multi_id)
        return data, entry

    def _expected_union(self):
        with self.app.app_context():
            names = set()
            for rn in ("admin", "instructor"):
                role = Role.query.filter_by(role_name=rn).first()
                names |= {p.permission_name for p in role.permissions.all()}
            return names

    def test_01_total_permissions_matches_db(self):
        data, _ = self._staff_entry()
        with self.app.app_context():
            self.assertEqual(data["total_permissions"], Permission.query.count())

    def test_02_multi_role_counted_as_union(self):
        _, entry = self._staff_entry()
        expected = self._expected_union()
        self.assertEqual(set(entry["permissions"]), expected)
        self.assertEqual(entry["permission_count"], len(expected))
        self.assertEqual(len(entry["permissions"]), len(set(entry["permissions"])), "no duplicates")

    def test_03_count_updates_immediately_after_role_change(self):
        with self.app.app_context():
            admin_perms = {
                p.permission_name
                for p in Role.query.filter_by(role_name="admin").first().permissions.all()
            }
            extra = sorted(
                p.permission_name for p in Permission.query.all() if p.permission_name not in admin_perms
            )
        if not extra:
            self.skipTest("admin role already has every permission")

        new_instructor_perms = sorted(set(self.original_instructor_perms) | {extra[0]})
        res = self.client.put(
            "/api/v1/roles/instructor/permissions",
            json={"permissions": new_instructor_perms},
            headers=self.headers,
        )
        self.assertEqual(res.status_code, 200, res.get_json())

        _, entry = self._staff_entry()
        self.assertIn(extra[0], entry["permissions"])
        self.assertEqual(entry["permission_count"], len(self._expected_union()))

    def test_04_role_counts_sum_equals_total(self):
        """ข้อ 11: ผลรวมจำนวนต่อบทบาทต้องเท่ากับจำนวนเจ้าหน้าที่ทั้งหมด (บัญชีหลายบทบาทนับครั้งเดียว)"""
        data, entry = self._staff_entry()
        self.assertEqual(sum(data["role_counts"].values()), data["total"])
        self.assertEqual(data["total"], len(data["staff"]))
        self.assertEqual(entry["roleId"], "admin")
        self.assertGreaterEqual(data["multi_role_count"], 1)
        for rid, n in data["role_counts"].items():
            self.assertEqual(n, sum(1 for s in data["staff"] if s["roleId"] == rid))

    def test_05_dashboard_staff_admins_count_is_distinct(self):
        """ข้อ 11: staffAdminsCount นับ admin/super_admin แบบไม่ซ้ำคน"""
        res = self.client.get("/api/v1/admin/dashboard/superadmin-stats", headers=self.headers)
        self.assertEqual(res.status_code, 200, res.get_json())
        stats = res.get_json()
        with self.app.app_context():
            expected = User.query.filter(
                User.roles.any(Role.role_name.in_(["admin", "super_admin"]))
            ).count()
        self.assertEqual(stats["staffAdminsCount"], expected)

    def test_05b_dashboard_counts_match_staff_page(self):
        """ข้อ 11: ตัวเลขบทบาทใน Dashboard รวมกันเท่ากับผู้ใช้ทั้งหมด และ staffCount ตรงกับหน้าจัดการเจ้าหน้าที่"""
        stats = self.client.get("/api/v1/admin/dashboard/superadmin-stats", headers=self.headers).get_json()
        staff, _ = self._staff_entry()
        primary = stats["usersByPrimaryRole"]
        self.assertEqual(sum(primary.values()), stats["totalUsers"])
        self.assertEqual(stats["staffCount"], staff["total"])
        for rid in ("super_admin", "admin", "instructor"):
            self.assertEqual(primary[rid], staff["role_counts"][rid])

    # ---------- ข้อ 11: สิทธิ์เฉพาะบุคคล ----------
    def test_06_override_grant_and_revoke_saved_to_db(self):
        _, entry = self._staff_entry()
        role_perms = set(entry["rolePermissions"])
        with self.app.app_context():
            all_perms = {p.permission_name for p in Permission.query.all()}
        extra = sorted(all_perms - role_perms)
        if not extra or not role_perms:
            self.skipTest("need both a missing and an existing permission")
        grant, revoke = extra[0], sorted(role_perms)[0]

        res = self.client.put(
            f"/api/v1/admin/staff/{self.multi_id}/permissions",
            json={"overrides": {grant: True, revoke: False}},
            headers=self.headers,
        )
        self.assertEqual(res.status_code, 200, res.get_json())

        _, entry = self._staff_entry()
        self.assertEqual(entry["customPermissions"], {grant: True, revoke: False})
        self.assertIn(grant, entry["permissions"])
        self.assertNotIn(revoke, entry["permissions"])
        self.assertEqual(entry["permission_count"], len(role_perms))  # +1 -1

        with self.app.app_context():
            u = db.session.get(User, __import__("uuid").UUID(self.multi_id))
            self.assertTrue(u.has_permission(grant))
            self.assertFalse(u.has_permission(revoke))

    def test_07_override_same_as_role_is_not_stored(self):
        _, entry = self._staff_entry()
        some_role_perm = sorted(entry["rolePermissions"])[0]
        res = self.client.put(
            f"/api/v1/admin/staff/{self.multi_id}/permissions",
            json={"overrides": {some_role_perm: True}},
            headers=self.headers,
        )
        self.assertEqual(res.status_code, 200, res.get_json())
        self.assertEqual(res.get_json()["customPermissions"], {})

    def test_08_override_rejects_bad_input_and_super_admin_target(self):
        bad = self.client.put(
            f"/api/v1/admin/staff/{self.multi_id}/permissions",
            json={"overrides": {"no.such_permission": True}},
            headers=self.headers,
        )
        self.assertEqual(bad.status_code, 400)
        with self.app.app_context():
            sa_id = str(User.query.filter_by(email=SUPER_EMAIL).first().user_id)
        self_edit = self.client.put(
            f"/api/v1/admin/staff/{sa_id}/permissions",
            json={"overrides": {}},
            headers=self.headers,
        )
        self.assertEqual(self_edit.status_code, 403)

    def test_09_admin_cannot_set_overrides(self):
        with self.app.app_context():
            u = User.query.filter_by(email=MULTI_EMAIL).first()
            admin_headers = {"Authorization": f"Bearer {create_access_token(identity=str(u.user_id))}"}
        res = self.client.put(
            f"/api/v1/admin/staff/{self.multi_id}/permissions",
            json={"overrides": {}},
            headers=admin_headers,
        )
        self.assertEqual(res.status_code, 403)

    # ---------- ข้อ 11: เพิ่มเจ้าหน้าที่ใหม่ลงฐานข้อมูล ----------
    def test_10_created_staff_updates_counts(self):
        before, _ = self._staff_entry()
        res = self.client.post(
            "/api/v1/admin/users",
            json={
                "email": NEW_STAFF_EMAIL,
                "display_name": "Item 11 Staff",
                "password": "Password123",
                "roles": ["instructor"],
            },
            headers=self.headers,
        )
        self.assertIn(res.status_code, (200, 201), res.get_json())
        after, _ = self._staff_entry()
        self.assertEqual(after["total"], before["total"] + 1)
        self.assertEqual(after["role_counts"]["instructor"], before["role_counts"]["instructor"] + 1)
        self.assertEqual(sum(after["role_counts"].values()), after["total"])


if __name__ == "__main__":
    unittest.main()
