"""create assistants

Revision ID: 0002
Revises: 0001
"""
from alembic import op
import sqlalchemy as sa

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'assistants',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('slug', sa.String(length=50), nullable=False),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('category', sa.String(length=20), nullable=False),
        sa.Column('accent', sa.String(length=7), nullable=False),
        sa.Column('prompt_version', sa.String(length=20), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('enabled', sa.Boolean(), nullable=False),
        sa.Column('sort_order', sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_assistants_slug'), 'assistants', ['slug'], unique=True)
    op.create_index(op.f('ix_assistants_category'), 'assistants', ['category'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_assistants_category'), table_name='assistants')
    op.drop_index(op.f('ix_assistants_slug'), table_name='assistants')
    op.drop_table('assistants')
