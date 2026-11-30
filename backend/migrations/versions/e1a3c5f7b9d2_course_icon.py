"""courses.icon (ไอคอนของคอร์สบนหัวการ์ด)

Revision ID: e1a3c5f7b9d2
Revises: d6e8f0a2b4c7
Create Date: 2026-11-27 03:10:00

คอร์สเดิมได้ icon = NULL จึงแสดงไอคอนเริ่มต้นเหมือนเดิม
"""
from alembic import op
import sqlalchemy as sa


revision = 'e1a3c5f7b9d2'
down_revision = 'd6e8f0a2b4c7'
branch_labels = None
depends_on = None


def upgrade():
    # ฐานข้อมูลเทสต์สร้างด้วย db.create_all() คอลัมน์อาจมีอยู่แล้ว
    cols = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('courses')}
    if 'icon' not in cols:
        op.add_column('courses', sa.Column('icon', sa.String(length=30), nullable=True))


def downgrade():
    op.drop_column('courses', 'icon')
