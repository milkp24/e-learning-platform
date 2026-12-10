"""quiz_answers.earned_score (คะแนนรายข้อที่ได้จริง รองรับคะแนนบางส่วน)

เดิมเก็บแค่ is_correct หน้าทบทวนจึงแสดงข้อจับคู่/เรียงลำดับที่ได้บางส่วนเป็น 0
คำตอบเก่าเป็น NULL (หน้าทบทวนใช้ is_correct แทนแบบเดิม)

Revision ID: b4d6f8a0c2e3
Revises: a9c3e5f7b1d2
Create Date: 2026-12-08 21:20:00

"""
from alembic import op
import sqlalchemy as sa


revision = 'b4d6f8a0c2e3'
down_revision = 'a9c3e5f7b1d2'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('quiz_answers', schema=None) as batch_op:
        batch_op.add_column(sa.Column('earned_score', sa.Numeric(precision=7, scale=2), nullable=True))


def downgrade():
    with op.batch_alter_table('quiz_answers', schema=None) as batch_op:
        batch_op.drop_column('earned_score')
