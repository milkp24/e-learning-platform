# =====================================================================
# test_schema_migrations_match_models.py — ตรวจโครงสร้างสกีมา (3 ธ.ค. 2569)
# สร้างฐานข้อมูลเปล่า รัน migration ทั้งหมด (flask db upgrade) แล้วเทียบกับโมเดล SQLAlchemy
# ต้องไม่มีตาราง คอลัมน์ ชนิดข้อมูล nullable หรือ Foreign Key ที่ต่างกัน
# (เทสต์อื่นสร้างตารางด้วย db.create_all() จึงจับกรณี "มีในโมเดลแต่ไม่มี migration" ไม่ได้)
# ข้ามอัตโนมัติถ้าบัญชีฐานข้อมูลทดสอบไม่มีสิทธิ์สร้างฐานข้อมูล
# =====================================================================
import pytest
import sqlalchemy as sa
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy.engine import make_url

from app import create_app
from app.config import TestingPostgresConfig
from app.extensions import db

CHECK_DB = "elearning_schema_check_test"


def test_migrations_produce_same_schema_as_models():
    base_url = make_url(TestingPostgresConfig.SQLALCHEMY_DATABASE_URI)
    admin = sa.create_engine(base_url, isolation_level="AUTOCOMMIT")
    try:
        with admin.connect() as conn:
            conn.execute(sa.text(f'DROP DATABASE IF EXISTS "{CHECK_DB}"'))
            conn.execute(sa.text(f'CREATE DATABASE "{CHECK_DB}"'))
    except Exception as exc:  # ไม่มีสิทธิ์ CREATEDB หรือต่อฐานข้อมูลไม่ได้
        pytest.skip(f"สร้างฐานข้อมูลสำหรับตรวจสกีมาไม่ได้: {exc.__class__.__name__}")
    finally:
        admin.dispose()

    class SchemaCheckConfig(TestingPostgresConfig):
        SQLALCHEMY_DATABASE_URI = base_url.set(database=CHECK_DB).render_as_string(hide_password=False)

    from flask_migrate import upgrade

    app = create_app(SchemaCheckConfig)
    try:
        with app.app_context():
            upgrade()
            with db.engine.connect() as conn:
                diff = compare_metadata(MigrationContext.configure(conn, opts={"compare_type": True}), db.metadata)
            db.engine.dispose()
        assert diff == [], "migration กับโมเดลไม่ตรงกัน:\n" + "\n".join(repr(d)[:200] for d in diff)
    finally:
        admin = sa.create_engine(base_url, isolation_level="AUTOCOMMIT")
        with admin.connect() as conn:
            conn.execute(sa.text(f'DROP DATABASE IF EXISTS "{CHECK_DB}"'))
        admin.dispose()
