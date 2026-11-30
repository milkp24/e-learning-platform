"""user_permission_overrides (ข้อ 11: สิทธิ์เฉพาะบุคคลของเจ้าหน้าที่)

Revision ID: b4d2e6f8a1c3
Revises: a9c3e1f5b7d2
Create Date: 2026-11-26 16:30:00

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision = 'b4d2e6f8a1c3'
down_revision = 'a9c3e1f5b7d2'
branch_labels = None
depends_on = None


def upgrade():
    # ฐานข้อมูลเทสต์ถูกสร้างด้วย db.create_all() ด้วย ถ้ามีตารางแล้วให้ข้าม
    if 'user_permission_overrides' in sa.inspect(op.get_bind()).get_table_names():
        return
    op.create_table(
        'user_permission_overrides',
        sa.Column('override_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('permission_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('granted', sa.Boolean(), nullable=False),
        sa.Column('updated_by', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.user_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['permission_id'], ['permissions.permission_id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['updated_by'], ['users.user_id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('override_id'),
        sa.UniqueConstraint('user_id', 'permission_id', name='uq_user_permission_override'),
    )
    op.create_index('ix_user_permission_overrides_user_id', 'user_permission_overrides', ['user_id'])


def downgrade():
    op.drop_index('ix_user_permission_overrides_user_id', table_name='user_permission_overrides')
    op.drop_table('user_permission_overrides')
