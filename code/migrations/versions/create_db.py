"""添加Alert处理字段

Revision ID: 1a2b3c4d5e6f
Revises: 
Create Date: 2025-04-05 11:25:00

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '1a2b3c4d5e6f'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # 添加新字段到alerts表
    with op.batch_alter_table('alerts', schema=None) as batch_op:
        batch_op.add_column(sa.Column('processed_at', sa.DateTime(), nullable=True))
        batch_op.add_column(sa.Column('processed_by_id', sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column('notes', sa.Text(), nullable=True))
        batch_op.add_column(sa.Column('action_taken', sa.String(length=50), nullable=True))
        batch_op.add_column(sa.Column('false_alarm_reason', sa.String(length=50), nullable=True))
        batch_op.create_foreign_key('fk_alerts_processed_by_id_users', 'users', ['processed_by_id'], ['id'])


def downgrade():
    # 移除添加的字段
    with op.batch_alter_table('alerts', schema=None) as batch_op:
        batch_op.drop_constraint('fk_alerts_processed_by_id_users', type_='foreignkey')
        batch_op.drop_column('false_alarm_reason')
        batch_op.drop_column('action_taken')
        batch_op.drop_column('notes')
        batch_op.drop_column('processed_by_id')
        batch_op.drop_column('processed_at') 