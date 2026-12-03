"""ล็อกบทถัดไปจนกว่าจะสอบแบบทดสอบท้ายบทผ่าน + ผู้สอนปลดล็อกให้รายคน

Revision ID: e3f5a7b9c1d4
Revises: d2e4f6a8b0c1
Create Date: 2026-12-03 17:30:00

- courses.require_quiz_pass: คอร์สที่มีอยู่แล้วตั้งเป็น false (ผู้เรียนเดิมไม่ติดล็อกกะทันหัน)
  คอร์สที่สร้างใหม่หลังจากนี้เปิดไว้ (ค่าเริ่มต้นในโมเดล) ผู้สอนเปิด/ปิดได้ในหน้าแก้ไขคอร์ส
- lesson_quiz_waivers: ผู้สอนยกเว้นแบบทดสอบท้ายบทให้ผู้เรียนรายคน
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = 'e3f5a7b9c1d4'
down_revision = 'd2e4f6a8b0c1'
branch_labels = None
depends_on = None


def upgrade():
    inspector = sa.inspect(op.get_bind())
    if 'require_quiz_pass' not in {c['name'] for c in inspector.get_columns('courses')}:
        op.add_column(
            'courses',
            sa.Column('require_quiz_pass', sa.Boolean(), nullable=False, server_default=sa.false()),
        )

    if 'lesson_quiz_waivers' not in inspector.get_table_names():
        op.create_table(
            'lesson_quiz_waivers',
            sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('lesson_id', postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column('granted_by', postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column('reason', sa.String(length=500), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
            sa.ForeignKeyConstraint(['lesson_id'], ['lessons.lesson_id'], ondelete='CASCADE'),
            sa.ForeignKeyConstraint(['granted_by'], ['users.user_id'], ondelete='SET NULL'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('user_id', 'lesson_id', name='uq_user_lesson_quiz_waiver'),
        )
        op.create_index(op.f('ix_lesson_quiz_waivers_user_id'), 'lesson_quiz_waivers', ['user_id'], unique=False)
        op.create_index(op.f('ix_lesson_quiz_waivers_lesson_id'), 'lesson_quiz_waivers', ['lesson_id'], unique=False)


def downgrade():
    op.drop_index(op.f('ix_lesson_quiz_waivers_lesson_id'), table_name='lesson_quiz_waivers')
    op.drop_index(op.f('ix_lesson_quiz_waivers_user_id'), table_name='lesson_quiz_waivers')
    op.drop_table('lesson_quiz_waivers')
    op.drop_column('courses', 'require_quiz_pass')
