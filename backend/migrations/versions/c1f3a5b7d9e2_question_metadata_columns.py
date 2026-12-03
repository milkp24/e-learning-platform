"""questions/question_options: คอลัมน์ที่มีในโมเดลแต่ไม่เคยมี migration

Revision ID: c1f3a5b7d9e2
Revises: b8d0f2a4c6e1
Create Date: 2026-12-03 10:40:00

ตรวจโครงสร้างสกีมา (3 ธ.ค. 2569): สร้างฐานข้อมูลใหม่ด้วย `flask db upgrade` แล้วเทียบกับโมเดล
พบ 10 คอลัมน์ที่โมเดลใช้แต่ไม่มี migration สร้าง ฐานข้อมูลที่สร้างจาก migration อย่างเดียว
จะเปิดหน้าแบบทดสอบหรือรัน `flask seed-iot101` ไม่ได้ (column does not exist)

- questions: image_url, points, scenario, difficulty, skill, concept, learning_objective, chapter, episode
- question_options: image_url
ทุกคอลัมน์ nullable เพิ่มอย่างเดียว ไม่แก้ข้อมูลเดิม และข้ามคอลัมน์ที่มีอยู่แล้ว
(ฐานข้อมูลที่เคยสร้างด้วย db.create_all() หรือเพิ่มคอลัมน์เองไว้แล้ว รันได้ไม่ error)
"""
from alembic import op
import sqlalchemy as sa


revision = 'c1f3a5b7d9e2'
down_revision = 'b8d0f2a4c6e1'
branch_labels = None
depends_on = None

QUESTION_COLUMNS = [
    ('image_url', sa.String(500)),
    ('points', sa.Numeric(5, 2)),
    ('scenario', sa.Text()),
    ('difficulty', sa.String(20)),
    ('skill', sa.String(50)),
    ('concept', sa.String(100)),
    ('learning_objective', sa.Text()),
    ('chapter', sa.String(50)),
    ('episode', sa.String(50)),
]


def _columns(table):
    return {c['name'] for c in sa.inspect(op.get_bind()).get_columns(table)}


def upgrade():
    existing = _columns('questions')
    for name, col_type in QUESTION_COLUMNS:
        if name not in existing:
            kwargs = {'server_default': sa.text('1.0')} if name == 'points' else {}
            op.add_column('questions', sa.Column(name, col_type, nullable=True, **kwargs))
    if 'image_url' not in _columns('question_options'):
        op.add_column('question_options', sa.Column('image_url', sa.String(500), nullable=True))


def downgrade():
    op.drop_column('question_options', 'image_url')
    for name, _ in reversed(QUESTION_COLUMNS):
        op.drop_column('questions', name)
