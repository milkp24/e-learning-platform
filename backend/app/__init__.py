import click
from flask import Flask, jsonify
from app.config import Config
from app.extensions import db, migrate, jwt, cors, limiter
import app.models  # Ensure models are registered for migrations
from app.models.role import seed_default_roles
from app.utils.errors import register_error_handlers
from app.routes import (
    auth_bp,
    users_bp,
    student_bp,
    roles_bp,
    classrooms_bp,
    instructor_bp,
    lessons_bp,
    journals_bp,
    admin_bp,
    schools_bp,
    media_bp,
    quizzes_bp,
    exercises_bp
)


def create_app(config_class=Config):
    """Application factory for the Flask app."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Initialize Flask extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    limiter.init_app(app)
    cors.init_app(
        app,
        resources={r"/*": {"origins": app.config.get("CORS_ORIGINS", "*")}},
        supports_credentials=True
    )

    # ข้อ 39: ทุก Error ตอบเป็น JSON ภาษาไทย ไม่ส่งรายละเอียดทางเทคนิคให้ผู้ใช้
    register_error_handlers(app)

    # 429 Too Many Requests Error Handler (Rate Limiting)
    @app.errorhandler(429)
    def ratelimit_handler(e):
        return jsonify({
            "error": "Too Many Requests",
            "message": "คำขอถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง"
        }), 429

    # Register Blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(student_bp)
    app.register_blueprint(roles_bp)
    app.register_blueprint(classrooms_bp)
    app.register_blueprint(instructor_bp)
    app.register_blueprint(lessons_bp)
    app.register_blueprint(journals_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(schools_bp)
    app.register_blueprint(media_bp)
    app.register_blueprint(quizzes_bp)
    app.register_blueprint(exercises_bp)

    # Ensure default roles (student, instructor, admin) are seeded
    with app.app_context():
        try:
            seed_default_roles()
        except Exception:
            pass

    # Base Health Check Route
    @app.route("/")
    def home():
        return {
            "message": "E-Learning API is running",
            "status": "healthy"
        }

    # Register Flask CLI Commands
    @app.cli.command("create-super-admin")
    def create_super_admin_command():
        """Secure CLI command to provision the first Super Admin."""
        from create_superadmin import provision_first_super_admin
        success = provision_first_super_admin()
        if not success:
            raise SystemExit(1)

    @app.cli.command("cleanup-demo-data")
    @click.option("--apply", "do_apply", is_flag=True, help="ทำจริง (ไม่ใส่ = แสดงรายการอย่างเดียว)")
    def cleanup_demo_data_command(do_apply):
        """เก็บข้อมูลก่อน Demo: ซ่อนบทที่ค้างใน IoT 101 และเก็บคอร์สทดสอบเป็น archived (กู้คืนได้)"""
        from app.services.demo_cleanup_service import apply_cleanup, plan_cleanup
        plan = plan_cleanup()
        print("== บทใน IoT 101 ที่ไม่อยู่ในหลักสูตร → เปลี่ยนเป็นฉบับร่าง")
        for lesson in plan["stray_lessons"]:
            print(f"   - #{lesson.sequence_no} {lesson.title} (status={lesson.status}) {lesson.lesson_id}")
        if not plan["stray_lessons"]:
            print("   (ไม่มี)")
        print("== คอร์สทดสอบ → archived")
        for c, lessons, members, why in plan["test_courses"]:
            print(f"   - {c.title} | {lessons} บท | {members} สมาชิก | {why} | {c.classroom_id}")
        if not plan["test_courses"]:
            print("   (ไม่มี)")
        if plan["instructor_note"]:
            print(f"== หมายเหตุ: {plan['instructor_note']}")
        if do_apply:
            apply_cleanup(plan)
            print("ทำเรียบร้อยแล้ว (กู้คืนได้: เปลี่ยนสถานะบท/คอร์สกลับในหน้าจัดการ)")
        else:
            print("ยังไม่ได้เปลี่ยนอะไร ถ้ารายการถูกต้องให้รันอีกครั้งพร้อม --apply")

    @app.cli.command("seed-iot101")
    def seed_iot101_command():
        """สร้าง/อัปเดตคอร์ส IoT 101 (Chapter 0–7, EP, Mission ท้ายบท, แบบทดสอบ) รันซ้ำได้"""
        from app.services.iot101_seed_service import seed_iot101_course
        summary = seed_iot101_course()
        action = "สร้าง" if summary["created"] else "อัปเดต"
        print(
            f"{action}คอร์ส IoT 101 เรียบร้อย: {summary['chapters']} บท, {summary['episodes']} EP, "
            f"{summary['missions']} Mission, {summary['questions']} คำถาม (course_id={summary['course_id']})"
        )

    return app