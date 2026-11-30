import uuid
from sqlalchemy import or_, func
from app.extensions import db
from app.models.user import User, UserProfile
from app.models.role import Role
from app.models.classroom import Classroom, ClassroomMember
from app.models.school import School, SchoolUser, Student, SchoolClassroom, ClassroomStudent
from app.models.course_access import (
    CourseSchoolAccess, CourseUserOverride,
    SCHOOL_ACCESS_ALL, SCHOOL_ACCESS_SELECTED, SCHOOL_ACCESS_MODES,
    OVERRIDE_INCLUDE, OVERRIDE_EXCLUDE, OVERRIDE_TYPES,
    COURSE_ROLE_STUDENT, COURSE_ROLES,
)

# =====================================================================
# course_access_service.py: สิทธิ์เข้าคอร์สตามโรงเรียน / ระดับชั้น / รายบุคคล (Phase 2)
#
# ลำดับการตรวจสิทธิ์ (has_school_access)
#   1. ถูกยกเว้นในคอร์สนี้                        -> เข้าไม่ได้
#   2. ถูกเพิ่มรายคน หรือลงทะเบียนอยู่ในคอร์สแล้ว   -> เข้าได้
#   3. ตามรูปแบบสิทธิ์ของคอร์ส
#        all      : ทุกโรงเรียน (ถ้าจำกัดชั้นปี ต้องมีชั้นที่ตรง)
#        selected : ต้องสังกัดโรงเรียนที่ได้รับสิทธิ์ และชั้นปีตรงกับที่โรงเรียนนั้นเปิด
# ผู้จัดการคอร์ส (เจ้าของ / Admin) ไม่ต้องผ่านกติกานี้ ตรวจแยกใน ClassroomService
# =====================================================================

# ระดับชั้นที่แสดงในฟอร์มเสมอ ระดับชั้นอื่นที่มีในข้อมูลห้องเรียน/นักเรียนจะต่อท้าย
DEFAULT_GRADES = ["ม.1", "ม.2", "ม.3", "ม.4", "ม.5", "ม.6"]
MAX_GRADES = 30
MAX_SCHOOLS = 500
LEARNER_LIMIT = 500


class CourseAccessError(Exception):
    def __init__(self, message: str, status_code: int = 400, error: str = "Bad Request"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error = error


def _norm_grade(value) -> str:
    """เทียบระดับชั้นแบบไม่สนช่องว่าง เช่น 'ม. 4' = 'ม.4'"""
    return "".join(str(value or "").split())


class CourseAccessService:

    # -----------------------------------------------------------------
    # ตรวจและแปลงข้อมูล
    # -----------------------------------------------------------------
    @staticmethod
    def clean_grades(raw):
        """None / [] / ครบทุกชั้นในค่าเริ่มต้น = ทุกชั้นปี (เก็บเป็น None)"""
        if raw is None:
            return None
        if not isinstance(raw, (list, tuple)):
            raise CourseAccessError("ระดับชั้นต้องเป็นรายการ เช่น [\"ม.4\", \"ม.5\"]", 400, "Validation Error")
        seen, grades = set(), []
        for g in raw:
            text = str(g or "").strip()
            if not text:
                continue
            if len(text) > 50:
                raise CourseAccessError("ชื่อระดับชั้นยาวเกิน 50 ตัวอักษร", 400, "Validation Error")
            key = _norm_grade(text)
            if key not in seen:
                seen.add(key)
                grades.append(text)
        if len(grades) > MAX_GRADES:
            raise CourseAccessError("เลือกระดับชั้นได้ไม่เกิน 30 ชั้น", 400, "Validation Error")
        if not grades:
            return None
        if seen >= {_norm_grade(g) for g in DEFAULT_GRADES} and len(seen) == len(DEFAULT_GRADES):
            return None
        return grades

    @staticmethod
    def _uuid(raw, label="รหัส"):
        try:
            return uuid.UUID(str(raw))
        except (ValueError, TypeError):
            raise CourseAccessError(f"{label}ไม่ถูกต้อง", 400, "Bad Request")

    # -----------------------------------------------------------------
    # ข้อมูลผู้ใช้: สังกัดโรงเรียน และระดับชั้น
    # -----------------------------------------------------------------
    @staticmethod
    def user_school_ids(user) -> set:
        rows = db.session.query(SchoolUser.school_id).filter(SchoolUser.user_id == user.user_id).all()
        return {r[0] for r in rows}

    @staticmethod
    def user_grades(user) -> set:
        """ระดับชั้นจากโปรไฟล์นักเรียน + ห้องเรียนที่นักเรียนอยู่ (อยู่หลายห้องได้)"""
        grades = set()
        student = Student.query.filter_by(user_id=user.user_id).first()
        if not student:
            return grades
        if student.grade_level:
            grades.add(_norm_grade(student.grade_level))
        rows = (
            db.session.query(SchoolClassroom.grade_level)
            .join(ClassroomStudent, ClassroomStudent.classroom_id == SchoolClassroom.classroom_id)
            .filter(ClassroomStudent.student_id == student.student_id)
            .all()
        )
        grades.update(_norm_grade(r[0]) for r in rows if r[0])
        return grades

    @staticmethod
    def _grades_match(allowed, user_grades: set) -> bool:
        if not allowed:
            return True
        return bool({_norm_grade(g) for g in allowed} & user_grades)

    # -----------------------------------------------------------------
    # ตรวจสิทธิ์
    # -----------------------------------------------------------------
    @staticmethod
    def is_unrestricted(course: Classroom) -> bool:
        return (course.school_access_mode or SCHOOL_ACCESS_ALL) == SCHOOL_ACCESS_ALL and not course.all_grades

    @classmethod
    def has_school_access(cls, course: Classroom, user) -> bool:
        if not course:
            return False
        if not user:
            # Guest ไม่มีโรงเรียน/ชั้นปี จึงเห็นได้เฉพาะคอร์สที่ไม่จำกัดสิทธิ์
            return cls.is_unrestricted(course)
        override = db.session.get(CourseUserOverride, (course.classroom_id, user.user_id))
        if override and override.type == OVERRIDE_EXCLUDE:
            return False
        if override and override.type == OVERRIDE_INCLUDE:
            return True
        if course.has_member(user.user_id):
            return True
        if cls.is_unrestricted(course):
            return True
        grades = cls.user_grades(user)
        if (course.school_access_mode or SCHOOL_ACCESS_ALL) == SCHOOL_ACCESS_ALL:
            return cls._grades_match(course.all_grades, grades)
        school_ids = cls.user_school_ids(user)
        if not school_ids:
            return False
        rows = CourseSchoolAccess.query.filter(
            CourseSchoolAccess.course_id == course.classroom_id,
            CourseSchoolAccess.school_id.in_(school_ids),
        ).all()
        return any(cls._grades_match(r.grades, grades) for r in rows)

    @staticmethod
    def is_excluded(course: Classroom, user) -> bool:
        if not course or not user:
            return False
        o = db.session.get(CourseUserOverride, (course.classroom_id, user.user_id))
        return bool(o and o.type == OVERRIDE_EXCLUDE)

    # -----------------------------------------------------------------
    # อ่าน / บันทึกสิทธิ์โรงเรียนของคอร์ส
    # -----------------------------------------------------------------
    @staticmethod
    def get_access(course: Classroom) -> dict:
        rows = (
            CourseSchoolAccess.query.filter_by(course_id=course.classroom_id)
            .join(School, School.school_id == CourseSchoolAccess.school_id)
            .order_by(School.name)
            .all()
        )
        return {
            "mode": course.school_access_mode or SCHOOL_ACCESS_ALL,
            "all_grades": list(course.all_grades) if course.all_grades else None,
            "schools": [r.to_dict() for r in rows],
        }

    @classmethod
    def apply_access(cls, course: Classroom, data) -> None:
        """บันทึกสิทธิ์โรงเรียน (ยังไม่ commit)
        data = {mode, all_grades, schools: [{school_id, grades}]}
        เปลี่ยนเฉพาะแถวที่ต่างจากเดิม โรงเรียนที่ไม่ได้แก้จึงไม่ถูกแตะ
        """
        if not isinstance(data, dict):
            raise CourseAccessError("ข้อมูลสิทธิ์โรงเรียนไม่ถูกต้อง", 400, "Validation Error")
        mode = str(data.get("mode") or SCHOOL_ACCESS_ALL).strip().lower()
        if mode not in SCHOOL_ACCESS_MODES:
            raise CourseAccessError("รูปแบบสิทธิ์ต้องเป็น all หรือ selected", 400, "Validation Error")

        wanted = {}
        if mode == SCHOOL_ACCESS_SELECTED:
            schools = data.get("schools") or []
            if not isinstance(schools, list) or not schools:
                raise CourseAccessError(
                    "กรุณาเลือกอย่างน้อย 1 โรงเรียน หรือเลือก “อนุญาตทุกโรงเรียน”", 400, "Validation Error"
                )
            if len(schools) > MAX_SCHOOLS:
                raise CourseAccessError("เลือกโรงเรียนได้ไม่เกิน 500 แห่ง", 400, "Validation Error")
            for item in schools:
                if not isinstance(item, dict):
                    item = {"school_id": item}
                sid = cls._uuid(item.get("school_id"), "รหัสโรงเรียน")
                wanted[sid] = cls.clean_grades(item.get("grades"))
            found = {r[0] for r in db.session.query(School.school_id).filter(School.school_id.in_(list(wanted))).all()}
            missing = set(wanted) - found
            if missing:
                raise CourseAccessError("ไม่พบโรงเรียนบางแห่งที่เลือก กรุณาโหลดรายการใหม่", 404, "Not Found")

        course.school_access_mode = mode
        course.all_grades = cls.clean_grades(data.get("all_grades")) if mode == SCHOOL_ACCESS_ALL else None

        existing = {r.school_id: r for r in CourseSchoolAccess.query.filter_by(course_id=course.classroom_id).all()}
        # โหมด all ไม่ลบรายชื่อโรงเรียนเดิม เผื่อสลับกลับมา selected แล้วได้ค่าเดิม
        if mode == SCHOOL_ACCESS_ALL:
            return
        for sid, row in existing.items():
            if sid not in wanted:
                db.session.delete(row)
        for sid, grades in wanted.items():
            row = existing.get(sid)
            if row is None:
                db.session.add(CourseSchoolAccess(course_id=course.classroom_id, school_id=sid, grades=grades))
            elif (row.grades or None) != grades:
                row.grades = grades

    # -----------------------------------------------------------------
    # ตัวเลือกในฟอร์ม
    # -----------------------------------------------------------------
    @staticmethod
    def options() -> dict:
        schools = School.query.order_by(School.name).all()
        grades = list(DEFAULT_GRADES)
        known = {_norm_grade(g) for g in grades}
        extra = set()
        for (g,) in db.session.query(SchoolClassroom.grade_level).filter(SchoolClassroom.grade_level.isnot(None)).distinct():
            extra.add(str(g).strip())
        for (g,) in db.session.query(Student.grade_level).filter(Student.grade_level.isnot(None)).distinct():
            extra.add(str(g).strip())
        for g in sorted(extra):
            if g and _norm_grade(g) not in known:
                known.add(_norm_grade(g))
                grades.append(g)
        return {
            "schools": [
                {"school_id": str(s.school_id), "name": s.name, "code": s.code, "status": s.status}
                for s in schools
            ],
            "grades": grades,
        }

    # -----------------------------------------------------------------
    # ผู้เรียนของคอร์ส (แท็บ "ผู้เรียน (รายบุคคล)")
    # -----------------------------------------------------------------
    @staticmethod
    def _name(user) -> str:
        p = user.profile if user else None
        if p and p.display_name:
            return p.display_name
        if p and (p.first_name or p.last_name):
            return " ".join(x for x in [p.first_name, p.last_name] if x)
        return user.email if user else ""

    @classmethod
    def _school_map(cls, user_ids) -> dict:
        out = {}
        if not user_ids:
            return out
        rows = (
            db.session.query(SchoolUser.user_id, School.school_id, School.name)
            .join(School, School.school_id == SchoolUser.school_id)
            .filter(SchoolUser.user_id.in_(list(user_ids)))
            .all()
        )
        for uid, sid, name in rows:
            out.setdefault(uid, []).append({"school_id": str(sid), "name": name})
        return out

    @classmethod
    def _grade_map(cls, user_ids) -> dict:
        out = {}
        if not user_ids:
            return out
        for uid, g in db.session.query(Student.user_id, Student.grade_level).filter(Student.user_id.in_(list(user_ids))):
            if g:
                out.setdefault(uid, set()).add(str(g).strip())
        rows = (
            db.session.query(Student.user_id, SchoolClassroom.grade_level)
            .join(ClassroomStudent, ClassroomStudent.student_id == Student.student_id)
            .join(SchoolClassroom, SchoolClassroom.classroom_id == ClassroomStudent.classroom_id)
            .filter(Student.user_id.in_(list(user_ids)))
            .all()
        )
        for uid, g in rows:
            if g:
                out.setdefault(uid, set()).add(str(g).strip())
        return out

    @classmethod
    def _rule_user_ids(cls, course: Classroom) -> set:
        """นักเรียนที่ได้สิทธิ์จากโรงเรียน/ชั้นปี (เฉพาะคนที่สังกัดโรงเรียน)"""
        student_role = Role.query.filter_by(role_name="student").first()
        if not student_role:
            return set()
        mode = course.school_access_mode or SCHOOL_ACCESS_ALL
        q = (
            db.session.query(SchoolUser.user_id, SchoolUser.school_id)
            .join(User, User.user_id == SchoolUser.user_id)
            .filter(User.roles.any(Role.role_id == student_role.role_id), User.status == "active")
        )
        if mode == SCHOOL_ACCESS_SELECTED:
            access = {r.school_id: r.grades for r in CourseSchoolAccess.query.filter_by(course_id=course.classroom_id)}
            if not access:
                return set()
            q = q.filter(SchoolUser.school_id.in_(list(access)))
        else:
            access = None
        pairs = q.limit(LEARNER_LIMIT * 4).all()
        grade_map = cls._grade_map({uid for uid, _ in pairs})
        result = set()
        for uid, sid in pairs:
            allowed = course.all_grades if access is None else access.get(sid)
            if cls._grades_match(allowed, {_norm_grade(g) for g in grade_map.get(uid, set())}):
                result.add(uid)
        return result

    @classmethod
    def list_learners(cls, course: Classroom) -> dict:
        overrides = {o.user_id: o for o in CourseUserOverride.query.filter_by(course_id=course.classroom_id)}
        members = {m.user_id for m in course.members}
        rule_ids = cls._rule_user_ids(course)
        all_ids = (rule_ids | members | set(overrides))
        truncated = len(all_ids) > LEARNER_LIMIT
        all_ids = set(list(all_ids)[:LEARNER_LIMIT]) | set(overrides)
        users = {u.user_id: u for u in User.query.filter(User.user_id.in_(list(all_ids))).all()} if all_ids else {}
        schools = cls._school_map(all_ids)
        grades = cls._grade_map(all_ids)

        rows = []
        for uid, u in users.items():
            o = overrides.get(uid)
            if o and o.type == OVERRIDE_EXCLUDE:
                source = "excluded"
            elif o and o.type == OVERRIDE_INCLUDE:
                source = "manual"
            elif uid in rule_ids:
                source = "rule"
            else:
                source = "member"  # ลงทะเบียน/ถูกเพิ่มเข้าคอร์สไว้แล้ว
            is_instructor = (o and o.course_role == "instructor") or (
                not o and (u.has_role("instructor") or u.has_role("admin"))
            )
            rows.append({
                "user_id": str(uid),
                "name": cls._name(u),
                "email": u.email,
                "schools": schools.get(uid, []),
                "grades": sorted(grades.get(uid, set())),
                "source": source,
                "rule_eligible": uid in rule_ids,
                "is_enrolled": uid in members,
                "course_role": "instructor" if is_instructor else COURSE_ROLE_STUDENT,
            })
        order = {"manual": 0, "rule": 1, "member": 2, "excluded": 3}
        rows.sort(key=lambda r: (r["course_role"] != "instructor", order.get(r["source"], 9), r["name"]))
        active = [r for r in rows if r["source"] != "excluded"]
        return {
            "learners": rows,
            "summary": {
                "active": len(active),
                "rule": sum(1 for r in active if r["source"] == "rule"),
                "manual": sum(1 for r in active if r["source"] == "manual"),
                "member": sum(1 for r in active if r["source"] == "member"),
                "excluded": len(rows) - len(active),
            },
            "truncated": truncated,
        }

    @classmethod
    def search_users(cls, course: Classroom, search: str) -> dict:
        """ค้นผู้ใช้เพื่อเพิ่มรายคน (ชื่อ / อีเมล) ไม่รวมคนที่มีสิทธิ์รายบุคคลในคอร์สนี้แล้ว"""
        search = (search or "").strip()
        if len(search) < 2:
            return {"users": []}
        like = f"%{search.lower()}%"
        taken = {o.user_id for o in CourseUserOverride.query.filter_by(course_id=course.classroom_id)}
        q = (
            User.query.outerjoin(UserProfile, UserProfile.user_id == User.user_id)
            .filter(User.status == "active")
            .filter(or_(
                func.lower(User.email).like(like),
                func.lower(UserProfile.display_name).like(like),
                func.lower(UserProfile.first_name).like(like),
                func.lower(UserProfile.last_name).like(like),
            ))
            .limit(20)
            .all()
        )
        users = [u for u in q if u.user_id not in taken]
        ids = {u.user_id for u in users}
        schools = cls._school_map(ids)
        grades = cls._grade_map(ids)
        return {"users": [{
            "user_id": str(u.user_id),
            "name": cls._name(u),
            "email": u.email,
            "schools": schools.get(u.user_id, []),
            "grades": sorted(grades.get(u.user_id, set())),
            "is_instructor": u.has_role("instructor") or u.has_role("admin"),
        } for u in users]}

    # -----------------------------------------------------------------
    # สิทธิ์รายบุคคล
    # -----------------------------------------------------------------
    @classmethod
    def set_override(cls, course: Classroom, caller, data) -> dict:
        if not isinstance(data, dict):
            raise CourseAccessError("JSON body is required.", 400, "Bad Request")
        otype = str(data.get("type") or "").strip().lower()
        if otype not in OVERRIDE_TYPES:
            raise CourseAccessError("type ต้องเป็น include (เพิ่มรายคน) หรือ exclude (ยกเว้น)", 400, "Validation Error")
        role = str(data.get("course_role") or COURSE_ROLE_STUDENT).strip().lower()
        if role not in COURSE_ROLES:
            raise CourseAccessError("บทบาทในคอร์สต้องเป็น student หรือ instructor", 400, "Validation Error")

        if data.get("email"):
            email = str(data.get("email")).strip().lower()
            target = User.query.filter(func.lower(User.email) == email).first()
        else:
            target = db.session.get(User, cls._uuid(data.get("user_id"), "รหัสผู้ใช้"))
        if not target:
            raise CourseAccessError("ไม่พบผู้ใช้ที่เลือก", 404, "Not Found")
        if str(target.user_id) == str(course.instructor_id):
            raise CourseAccessError("ผู้สอนเจ้าของคอร์สมีสิทธิ์อยู่แล้ว ไม่ต้องกำหนดรายบุคคล", 400, "Validation Error")
        if role == "instructor" and not (target.has_role("instructor") or target.has_role("admin")
                                         or target.has_role("super_admin")):
            raise CourseAccessError("บทบาทผู้สอนเลือกได้เฉพาะบัญชีที่เป็นผู้สอน", 400, "Validation Error")

        o = db.session.get(CourseUserOverride, (course.classroom_id, target.user_id))
        if o is None:
            o = CourseUserOverride(course_id=course.classroom_id, user_id=target.user_id,
                                   created_by=caller.user_id if caller else None)
            db.session.add(o)
        o.type = otype
        o.course_role = role
        db.session.commit()
        return {"message": "บันทึกสิทธิ์รายบุคคลแล้ว", "override": o.to_dict()}

    @classmethod
    def remove_override(cls, course: Classroom, user_id_raw) -> dict:
        uid = cls._uuid(user_id_raw, "รหัสผู้ใช้")
        o = db.session.get(CourseUserOverride, (course.classroom_id, uid))
        if not o:
            raise CourseAccessError("ผู้ใช้นี้ไม่มีสิทธิ์รายบุคคลในคอร์สนี้", 404, "Not Found")
        db.session.delete(o)
        db.session.commit()
        return {"message": "นำสิทธิ์รายบุคคลออกแล้ว"}
