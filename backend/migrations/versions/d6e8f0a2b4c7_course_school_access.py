"""course_school_access + course_user_overrides (Phase 2: สิทธิ์คอร์สตามโรงเรียน/ชั้นปี/รายบุคคล)

Revision ID: d6e8f0a2b4c7
Revises: b4d2e6f8a1c3
Create Date: 2026-11-27 03:00:00

คอร์สเดิมทั้งหมดได้ school_access_mode = 'all' จึงเข้าถึงได้เหมือนเดิม
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = 'd6e8f0a2b4c7'
down_revision = 'b4d2e6f8a1c3'
branch_labels = None
depends_on = None


def _existing():
    """ฐานข้อมูลเทสต์ถูกสร้างด้วย db.create_all() ด้วย ตาราง/คอลัมน์ใหม่อาจมีอยู่แล้ว จึงข้ามส่วนที่มีแล้ว"""
    insp = sa.inspect(op.get_bind())
    tables = set(insp.get_table_names())
    course_cols = {c['name'] for c in insp.get_columns('courses')}
    return tables, course_cols


def upgrade():
    tables, course_cols = _existing()
    if 'school_access_mode' not in course_cols:
        op.add_column('courses', sa.Column('school_access_mode', sa.String(length=20), nullable=False, server_default='all'))
    if 'all_grades' not in course_cols:
        op.add_column('courses', sa.Column('all_grades', sa.JSON(), nullable=True))

    if 'course_school_access' not in tables:
        _create_course_school_access()
    if 'course_user_overrides' not in tables:
        _create_course_user_overrides()


def _create_course_school_access():
    op.create_table(
        'course_school_access',
        sa.Column('course_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('school_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('grades', sa.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['course_id'], ['courses.classroom_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['school_id'], ['schools.school_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('course_id', 'school_id'),
    )
    op.create_index('ix_course_school_access_school_id', 'course_school_access', ['school_id'])


def _create_course_user_overrides():
    op.create_table(
        'course_user_overrides',
        sa.Column('course_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('type', sa.String(length=20), nullable=False),
        sa.Column('course_role', sa.String(length=20), nullable=False, server_default='student'),
        sa.Column('created_by', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['course_id'], ['courses.classroom_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['created_by'], ['users.user_id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('course_id', 'user_id'),
        sa.CheckConstraint("type IN ('include', 'exclude')", name='ck_course_user_override_type'),
        sa.CheckConstraint("course_role IN ('student', 'instructor')", name='ck_course_user_override_role'),
    )
    op.create_index('ix_course_user_overrides_user_id', 'course_user_overrides', ['user_id'])


def downgrade():
    op.drop_index('ix_course_user_overrides_user_id', table_name='course_user_overrides')
    op.drop_table('course_user_overrides')
    op.drop_index('ix_course_school_access_school_id', table_name='course_school_access')
    op.drop_table('course_school_access')
    op.drop_column('courses', 'all_grades')
    op.drop_column('courses', 'school_access_mode')
