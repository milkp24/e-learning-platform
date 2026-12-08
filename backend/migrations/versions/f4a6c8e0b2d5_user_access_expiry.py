"""users.access_expires_at (ข้อ 1.7: กำหนดอายุสิทธิ์การใช้งาน)

Revision ID: f4a6c8e0b2d5
Revises: e3f5a7b9c1d4
Create Date: 2026-12-04 14:00:00

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'f4a6c8e0b2d5'
down_revision = 'e3f5a7b9c1d4'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('access_expires_at', sa.DateTime(timezone=True), nullable=True))


def downgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.drop_column('access_expires_at')
