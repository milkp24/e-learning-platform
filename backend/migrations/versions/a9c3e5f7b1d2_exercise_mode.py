"""exercises.mode (practice / assessment)

โหมด assessment: ไม่มีปุ่มตรวจคำตอบก่อนส่ง เห็นผล เฉลย และคำอธิบายหลังส่งประเมินผลเท่านั้น
แบบฝึกหัดที่มีอยู่เดิมทั้งหมดเป็น assessment (server_default)

Revision ID: a9c3e5f7b1d2
Revises: f4a6c8e0b2d5
Create Date: 2026-12-08 10:30:00

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'a9c3e5f7b1d2'
down_revision = 'f4a6c8e0b2d5'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('exercises', schema=None) as batch_op:
        batch_op.add_column(sa.Column('mode', sa.String(length=20), nullable=False, server_default='assessment'))


def downgrade():
    with op.batch_alter_table('exercises', schema=None) as batch_op:
        batch_op.drop_column('mode')
