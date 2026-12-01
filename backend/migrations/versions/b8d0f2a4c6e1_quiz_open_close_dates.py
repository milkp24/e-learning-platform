"""quiz_conditions.available_from, available_until (วันเปิด/ปิดแบบทดสอบ Phase 2)

Revision ID: b8d0f2a4c6e1
Revises: a7c9e1f3b5d2
Create Date: 2026-12-01 11:00:00

แบบทดสอบเดิมได้ค่า NULL = เปิดให้ทำได้ตลอด เหมือนเดิม
"""
from alembic import op
import sqlalchemy as sa


revision = 'b8d0f2a4c6e1'
down_revision = 'a7c9e1f3b5d2'
branch_labels = None
depends_on = None


def upgrade():
    # ฐานข้อมูลเทสต์สร้างด้วย db.create_all() คอลัมน์อาจมีอยู่แล้ว
    cols = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('quiz_conditions')}
    if 'available_from' not in cols:
        op.add_column('quiz_conditions', sa.Column('available_from', sa.DateTime(timezone=True), nullable=True))
    if 'available_until' not in cols:
        op.add_column('quiz_conditions', sa.Column('available_until', sa.DateTime(timezone=True), nullable=True))


def downgrade():
    op.drop_column('quiz_conditions', 'available_until')
    op.drop_column('quiz_conditions', 'available_from')
