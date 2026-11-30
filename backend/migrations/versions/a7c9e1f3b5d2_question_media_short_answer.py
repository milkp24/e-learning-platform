"""questions.video_url, code_snippet, code_language (Phase 2 ข้อ 8, 10, 11)

Revision ID: a7c9e1f3b5d2
Revises: e1a3c5f7b9d2
Create Date: 2026-11-30 18:30:00

- เพิ่มลิงก์วิดีโอและตัวอย่างโค้ดประกอบคำถามแบบทดสอบ
- คำถามแบบข้อความ (short_answer) ไม่ต้องเพิ่มตาราง: คำตอบที่ยอมรับเก็บใน question_options (is_correct = true)
คำถามเดิมได้ค่า NULL จึงแสดงผลเหมือนเดิม
"""
from alembic import op
import sqlalchemy as sa


revision = 'a7c9e1f3b5d2'
down_revision = 'e1a3c5f7b9d2'
branch_labels = None
depends_on = None


def upgrade():
    # ฐานข้อมูลเทสต์สร้างด้วย db.create_all() คอลัมน์อาจมีอยู่แล้ว
    cols = {c['name'] for c in sa.inspect(op.get_bind()).get_columns('questions')}
    if 'video_url' not in cols:
        op.add_column('questions', sa.Column('video_url', sa.String(length=500), nullable=True))
    if 'code_snippet' not in cols:
        op.add_column('questions', sa.Column('code_snippet', sa.Text(), nullable=True))
    if 'code_language' not in cols:
        op.add_column('questions', sa.Column('code_language', sa.String(length=30), nullable=True))


def downgrade():
    op.drop_column('questions', 'code_language')
    op.drop_column('questions', 'code_snippet')
    op.drop_column('questions', 'video_url')
