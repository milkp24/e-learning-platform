from flask import Blueprint, Response, request, jsonify
from flask_jwt_extended import jwt_required
from app.utils.decorators import roles_required, get_current_user
from app.services.classroom_service import ClassroomService, ClassroomServiceError
from app.services.course_access_service import CourseAccessService, CourseAccessError
from app.services.course_progress_service import CourseProgressService
from app.utils.errors import internal_error

# =====================================================================
# classrooms.py: Route Controller สำหรับ Course / Classroom และ Enrollment
# รองรับ UAT-020, UAT-026, UAT-027, UAT-030 (Course CRUD, Catalog, Enrollment)
# สถาปัตยกรรม: Thin Route Controller มอบหมาย Business Logic ให้ ClassroomService
# =====================================================================

classrooms_bp = Blueprint("classrooms", __name__, url_prefix="/api/v1/classrooms")
instructor_bp = Blueprint("instructor", __name__, url_prefix="/api/v1/instructor")

# รักษา Helper reference เพื่อความเข้ากันได้แบบ Backward Compatible
can_manage_classroom = ClassroomService.can_manage_classroom


# =====================================================================
# 1. Course Catalog & Classroom CRUD Endpoints
# =====================================================================

@classrooms_bp.route("", methods=["GET"])
@jwt_required(optional=True)
def list_classrooms():
    """
    แสดงรายการคอร์สเรียนทั้งหมดในระบบ (Course Catalog) (UAT-020, UAT-026)
    - รองรับทั้งผู้ใช้ที่ล็อกอินแล้ว และ Guest ที่ยังไม่ได้ล็อกอิน (jwt_required optional=True)
    - แสดงข้อมูลสรุปของแต่ละคอร์ส เช่น จำนวนบทเรียน, ผู้สอน, รูปปก
    """
    current_user = get_current_user()
    status_filter = request.args.get("status")
    try:
        result = ClassroomService.list_classrooms(current_user, status_filter)
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/categories", methods=["GET"])
def list_categories():
    """รายการหมวดหมู่คอร์สทั้งหมด (เปิดให้ทุกคนดูได้ ใช้ในฟอร์มสร้าง/แก้ไขคอร์สและตัวกรอง)"""
    try:
        return jsonify(ClassroomService.list_categories()), 200
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/my-enrollments", methods=["GET"])
@jwt_required()
def list_my_enrollments():
    """
    แสดงรายการคอร์สเรียนที่ผู้เรียนปัจจุบันลงทะเบียนไว้ (My Enrolled Courses) (UAT-030)
    """
    user = get_current_user()
    try:
        result = ClassroomService.list_my_enrollments(user)
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("", methods=["POST"])
@roles_required("instructor", "admin")
def create_classroom():
    """
    สร้างคอร์สเรียนใหม่ (UAT-027)
    - จำกัดสิทธิ์เฉพาะ Instructor และ Admin
    - รองรับชื่อคอร์ส (title), คำอธิบาย (description), รูปปก (thumbnail_url), และสถานะ (status)
    """
    user = get_current_user()
    data = request.get_json(silent=True)
    try:
        result, status_code = ClassroomService.create_classroom(user, data)
        return jsonify(result), status_code
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/<classroom_id>", methods=["GET"])
@jwt_required(optional=True)
def get_classroom(classroom_id):
    """
    ดูรายละเอียดของคอร์สเรียน พร้อมโครงสร้าง Chapters และ Episodes (UAT-020, UAT-026)
    - รองรับ Guest Preview: ดูภาพรวมและรายชื่อบทเรียนได้
    - หากล็อกอินแล้ว จะระบุสถานะ is_enrolled เพื่อให้หน้าบ้านแสดงปุ่ม เข้าเรียน หรือ ลงทะเบียน
    """
    current_user = get_current_user()
    try:
        result = ClassroomService.get_classroom(classroom_id, current_user)
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/<classroom_id>", methods=["PUT"])
@roles_required("instructor", "admin")
def update_classroom(classroom_id):
    """
    แก้ไขข้อมูลคอร์สเรียน (UAT-027)
    - จำกัดเฉพาะ Instructor เจ้าของคอร์ส หรือ Admin
    """
    user = get_current_user()
    data = request.get_json(silent=True)
    try:
        result = ClassroomService.update_classroom(classroom_id, user, data)
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/<classroom_id>/status", methods=["POST"])
@roles_required("instructor", "admin")
def change_classroom_status(classroom_id):
    """
    เปลี่ยนสถานะคอร์ส: เผยแพร่ / ส่งตรวจ / ยกเลิกเผยแพร่ / เก็บถาวร / กู้คืน
    ผลลัพธ์ขึ้นกับสิทธิ์ใน Permission Matrix (courses.publish, courses.unpublish)
    """
    user = get_current_user()
    try:
        return jsonify(ClassroomService.change_status(classroom_id, user, request.get_json(silent=True))), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code


@classrooms_bp.route("/<classroom_id>/review", methods=["POST"])
@roles_required("admin")
def review_classroom(classroom_id):
    """อนุมัติ / ไม่อนุมัติการเผยแพร่คอร์สที่รอตรวจสอบ (หน้าตรวจคอร์สก่อนเผยแพร่)"""
    user = get_current_user()
    try:
        return jsonify(ClassroomService.review_classroom(classroom_id, user, request.get_json(silent=True))), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code


@classrooms_bp.route("/<classroom_id>", methods=["DELETE"])
@roles_required("instructor", "admin")
def delete_classroom(classroom_id):
    """
    ลบคอร์สเรียน (UAT-027)
    - จำกัดเฉพาะ Instructor เจ้าของคอร์ส หรือ Admin
    - บทเรียน ตอนย่อย และเนื้อหา จะถูกลบตามแบบ CASCADE
    """
    user = get_current_user()
    try:
        result = ClassroomService.delete_classroom(classroom_id, user)
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


# =====================================================================
# 2. Enrollment Endpoints (การลงทะเบียนเรียน)
# =====================================================================

@classrooms_bp.route("/<classroom_id>/members", methods=["GET"])
@jwt_required()
def list_classroom_members(classroom_id):
    """แสดงรายชื่อสมาชิกที่ลงทะเบียนในคอร์สเรียน"""
    try:
        result = ClassroomService.list_classroom_members(classroom_id, get_current_user())
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/<classroom_id>/join", methods=["POST"])
@jwt_required()
def join_classroom(classroom_id):
    """
    ผู้เรียนลงทะเบียนเข้าสู่คอร์สเรียน (UAT-030)
    - ป้องกันการลงทะเบียนซ้ำ (คืนค่า 409 Conflict)
    """
    user = get_current_user()
    try:
        result, status_code = ClassroomService.join_classroom(classroom_id, user)
        return jsonify(result), status_code
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/<classroom_id>/members", methods=["POST"])
@roles_required("instructor", "admin")
def add_classroom_member(classroom_id):
    """เพิ่มผู้เรียนเข้าคอร์สโดย Instructor หรือ Admin"""
    caller = get_current_user()
    data = request.get_json(silent=True)
    try:
        result, status_code = ClassroomService.add_classroom_member(classroom_id, caller, data)
        return jsonify(result), status_code
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/<classroom_id>/members/<user_id>", methods=["DELETE"])
@jwt_required()
def remove_classroom_member(classroom_id, user_id):
    """ยกเลิกการลงทะเบียนเรียน (ผู้เรียนยกเลิกเอง หรือ Instructor/Admin นำออก)"""
    caller = get_current_user()
    try:
        result = ClassroomService.remove_classroom_member(classroom_id, user_id, caller)
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


# =====================================================================
# 2.1 Phase 2: สิทธิ์คอร์สตามโรงเรียน / ระดับชั้น / รายบุคคล
#     ใช้ได้เฉพาะผู้จัดการคอร์ส (ผู้สอนเจ้าของคอร์ส / Admin)
# =====================================================================

def _managed_course(classroom_id, user):
    """คืนคอร์สที่ผู้ใช้จัดการได้ ไม่เช่นนั้น raise ClassroomServiceError"""
    import uuid
    from app.extensions import db
    from app.models.classroom import Classroom
    try:
        c_uuid = uuid.UUID(str(classroom_id))
    except (ValueError, TypeError):
        raise ClassroomServiceError("Invalid classroom ID format.", 400, "Bad Request")
    course = db.session.get(Classroom, c_uuid)
    if not course:
        raise ClassroomServiceError("Classroom not found.", 404, "Not Found")
    if not ClassroomService.can_manage_classroom(course, user):
        raise ClassroomServiceError("Access denied: you are not the instructor owner of this classroom.", 403, "Forbidden")
    return course


def _access_call(fn):
    try:
        result = fn()
        if isinstance(result, tuple):
            return jsonify(result[0]), result[1]
        return jsonify(result), 200
    except (ClassroomServiceError, CourseAccessError) as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@classrooms_bp.route("/school-access/options", methods=["GET"])
@roles_required("instructor", "admin")
def school_access_options():
    """รายชื่อโรงเรียนและระดับชั้นสำหรับฟอร์มกำหนดสิทธิ์คอร์ส"""
    return _access_call(CourseAccessService.options)


@classrooms_bp.route("/<classroom_id>/school-access", methods=["GET"])
@roles_required("instructor", "admin")
def get_school_access(classroom_id):
    """ดูสิทธิ์โรงเรียน/ระดับชั้นของคอร์ส (ค่าที่บันทึกไว้เดิม)"""
    user = get_current_user()
    return _access_call(lambda: CourseAccessService.get_access(_managed_course(classroom_id, user)))


@classrooms_bp.route("/<classroom_id>/school-access", methods=["PUT"])
@roles_required("instructor", "admin")
def put_school_access(classroom_id):
    """บันทึกสิทธิ์โรงเรียน/ระดับชั้น body: {mode, all_grades, schools: [{school_id, grades}]}
    เปลี่ยนเฉพาะโรงเรียนที่ต่างจากเดิม ไม่กระทบโรงเรียนอื่นหรือคอร์สอื่น
    """
    from app.extensions import db
    user = get_current_user()
    data = request.get_json(silent=True)

    def run():
        course = _managed_course(classroom_id, user)
        try:
            CourseAccessService.apply_access(course, data)
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise
        return {"message": "บันทึกสิทธิ์โรงเรียนแล้ว", "school_access": CourseAccessService.get_access(course)}
    return _access_call(run)


@classrooms_bp.route("/<classroom_id>/learners", methods=["GET"])
@roles_required("instructor", "admin")
def list_course_learners(classroom_id):
    """ผู้เรียนของคอร์ส: ได้สิทธิ์จากโรงเรียน/ชั้นปี, เพิ่มรายคน, ลงทะเบียนแล้ว, ถูกยกเว้น"""
    user = get_current_user()
    return _access_call(lambda: CourseAccessService.list_learners(_managed_course(classroom_id, user)))


@classrooms_bp.route("/<classroom_id>/gradebook", methods=["GET"])
@roles_required("instructor", "admin")
def course_gradebook(classroom_id):
    """Phase 2 ข้อ 18–19: ความก้าวหน้าและคะแนนของผู้เรียนทุกคนในคอร์ส (ผู้สอนเจ้าของคอร์สและผู้ดูแล)"""
    user = get_current_user()
    return _access_call(lambda: CourseProgressService.gradebook(_managed_course(classroom_id, user)))


@classrooms_bp.route("/<classroom_id>/gradebook/export", methods=["GET"])
@roles_required("instructor", "admin")
def export_course_gradebook(classroom_id):
    """ส่งออกตารางคะแนนทั้งคอร์สเป็น CSV (เปิดด้วย Excel ได้)"""
    user = get_current_user()
    try:
        course = _managed_course(classroom_id, user)
        body = CourseProgressService.gradebook_csv(course)
    except (ClassroomServiceError, CourseAccessError) as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)
    filename = f"gradebook-{course.classroom_id}.csv"
    return Response(
        body,
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@classrooms_bp.route("/<classroom_id>/learners/<user_id>/quiz-waivers", methods=["POST"])
@roles_required("instructor", "admin")
def grant_quiz_waiver(classroom_id, user_id):
    """ปลดล็อกบทถัดไปให้ผู้เรียนรายคน โดยไม่ต้องสอบแบบทดสอบท้ายบทผ่าน (body: lesson_id, reason)"""
    user = get_current_user()
    return _access_call(lambda: CourseProgressService.grant_quiz_waiver(
        _managed_course(classroom_id, user), user, user_id, request.get_json(silent=True)
    ))


@classrooms_bp.route("/<classroom_id>/learners/<user_id>/quiz-waivers/<lesson_id>", methods=["DELETE"])
@roles_required("instructor", "admin")
def revoke_quiz_waiver(classroom_id, user_id, lesson_id):
    """ยกเลิกการปลดล็อก: ผู้เรียนต้องสอบแบบทดสอบท้ายบทให้ผ่านตามปกติ"""
    user = get_current_user()
    return _access_call(lambda: CourseProgressService.revoke_quiz_waiver(
        _managed_course(classroom_id, user), user, user_id, lesson_id
    ))


@classrooms_bp.route("/<classroom_id>/learners/<user_id>/progress", methods=["GET"])
@roles_required("instructor", "admin")
def learner_progress(classroom_id, user_id):
    """Phase 2 ข้อ 18 (UAT-039): ความก้าวหน้ารายคน สถานะรายบทและประวัติการทำแบบทดสอบ/แบบฝึกหัด"""
    user = get_current_user()
    return _access_call(lambda: CourseProgressService.learner_detail(_managed_course(classroom_id, user), user_id))


@classrooms_bp.route("/<classroom_id>/learners/search", methods=["GET"])
@roles_required("instructor", "admin")
def search_course_learners(classroom_id):
    """ค้นผู้ใช้เพื่อเพิ่มรายคน (?search=ชื่อหรืออีเมล อย่างน้อย 2 ตัวอักษร)"""
    user = get_current_user()
    search = request.args.get("search", "")
    return _access_call(lambda: CourseAccessService.search_users(_managed_course(classroom_id, user), search))


@classrooms_bp.route("/<classroom_id>/overrides", methods=["POST"])
@roles_required("instructor", "admin")
def set_course_override(classroom_id):
    """เพิ่มรายคน / ยกเว้น body: {user_id หรือ email, type: include|exclude, course_role: student|instructor}"""
    user = get_current_user()
    data = request.get_json(silent=True)
    return _access_call(lambda: CourseAccessService.set_override(_managed_course(classroom_id, user), user, data))


@classrooms_bp.route("/<classroom_id>/overrides/<user_id>", methods=["DELETE"])
@roles_required("instructor", "admin")
def delete_course_override(classroom_id, user_id):
    """นำสิทธิ์รายบุคคลออก (เลิกเพิ่มรายคน / คืนสิทธิ์ผู้ที่ถูกยกเว้น)"""
    user = get_current_user()
    return _access_call(lambda: CourseAccessService.remove_override(_managed_course(classroom_id, user), user_id))


# =====================================================================
# 3. Instructor Dashboard & Real Platform Stats APIs
# =====================================================================

def get_instructor_dashboard_data():
    """
    ดึงข้อมูล Dashboard สำหรับผู้สอน (Instructor Dashboard) จากฐานข้อมูลจริง
    - ตรวจสอบสิทธิ์ผู้สอน: เฉพาะ Instructor, Admin, Super Admin
    - ตรวจสอบ Object Ownership: Instructor เข้าถึงได้เฉพาะคอร์สของตนเอง
    """
    current_user = get_current_user()
    try:
        result = ClassroomService.get_instructor_dashboard(current_user)
        return jsonify(result), 200
    except ClassroomServiceError as e:
        return jsonify({"error": e.error, "message": e.message}), e.status_code
    except Exception as e:
        return internal_error(e)


@instructor_bp.route("/dashboard", methods=["GET"])
@jwt_required()
def instructor_dashboard():
    return get_instructor_dashboard_data()


@classrooms_bp.route("/instructor/dashboard", methods=["GET"])
@classrooms_bp.route("/instructor-dashboard", methods=["GET"])
@jwt_required()
def classrooms_instructor_dashboard():
    return get_instructor_dashboard_data()


@classrooms_bp.route("/public/stats", methods=["GET"])
@classrooms_bp.route("/platform-stats", methods=["GET"])
def get_platform_stats():
    """
    ข้อมูลสถิติภาพรวมแพลตฟอร์มสำหรับ Public / Guest Home (ดึงจริงจาก Database 100%)
    """
    try:
        result = ClassroomService.get_platform_stats()
        return jsonify(result), 200
    except Exception as e:
        return internal_error(e)
