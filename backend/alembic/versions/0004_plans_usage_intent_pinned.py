"""plan utilisateur, usage_records, intention des messages, conversations épinglées

Revision ID: 0004
Revises: 0003
"""
from alembic import op
import sqlalchemy as sa

revision = '0004'
down_revision = '0003'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('plan', sa.String(length=20), nullable=False, server_default='free'))
    op.add_column('conversations', sa.Column('pinned', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('messages', sa.Column('intent', sa.String(length=20), nullable=True))
    op.add_column('messages', sa.Column('intent_confidence', sa.Float(), nullable=True))
    op.create_table(
        'usage_records',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), nullable=False),
        sa.Column('conversation_id', sa.Uuid(), nullable=True),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('assistant_slug', sa.String(length=50), nullable=False),
        sa.Column('provider', sa.String(length=30), nullable=False),
        sa.Column('tokens_in', sa.Integer(), nullable=False),
        sa.Column('tokens_out', sa.Integer(), nullable=False),
        sa.Column('estimated', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('cost_estimate', sa.Float(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['conversation_id'], ['conversations.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_usage_records_user_id'), 'usage_records', ['user_id'])
    op.create_index(op.f('ix_usage_records_created_at'), 'usage_records', ['created_at'])


def downgrade() -> None:
    op.drop_table('usage_records')
    op.drop_column('messages', 'intent_confidence')
    op.drop_column('messages', 'intent')
    op.drop_column('conversations', 'pinned')
    op.drop_column('users', 'plan')
