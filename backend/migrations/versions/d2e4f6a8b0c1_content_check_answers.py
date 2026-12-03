"""content_check_answers: คำตอบคำถามแทรกในบทเรียน (Content ชนิด "check")

Revision ID: d2e4f6a8b0c1
Revises: c1f3a5b7d9e2
Create Date: 2026-12-03 11:30:00

ผู้เรียน 1 คน ต่อคำถามแทรก 1 ข้อ เก็บ 1 แถว (ตอบซ้ำได้ไม่จำกัด อัปเดตแถวเดิม)
- first_is_correct: ตอบถูกตั้งแต่ครั้งแรกหรือไม่ (ให้ผู้สอนดูว่าข้อไหนคนเข้าใจผิดเยอะ)
- is_correct / last_answer: ผลและคำตอบล่าสุด
ใช้เป็นเงื่อนไข "ตอบคำถามแทรกครบทุกข้อ" ก่อนกดเรียนจบบท (ไม่ต้องตอบถูก)
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision = 'd2e4f6a8b0c1'
down_revision = 'c1f3a5b7d9e2'
branch_labels = None
depends_on = None


def upgrade():
    if 'content_check_answers' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'content_check_answers',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('content_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False),
        sa.Column('first_is_correct', sa.Boolean(), nullable=False),
        sa.Column('is_correct', sa.Boolean(), nullable=False),
        sa.Column('last_answer', sa.JSON(), nullable=True),
        sa.Column('first_answered_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('last_answered_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['content_id'], ['contents.content_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'content_id', name='uq_user_content_check'),
    )
    op.create_index(op.f('ix_content_check_answers_user_id'), 'content_check_answers', ['user_id'], unique=False)
    op.create_index(op.f('ix_content_check_answers_content_id'), 'content_check_answers', ['content_id'], unique=False)


def downgrade():
    op.drop_index(op.f('ix_content_check_answers_content_id'), table_name='content_check_answers')
    op.drop_index(op.f('ix_content_check_answers_user_id'), table_name='content_check_answers')
    op.drop_table('content_check_answers')
