"""Add OAuth fields to users table

Revision ID: 20260815_add_oauth
Revises: da8d4c46fb92
Create Date: 2026-08-15 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '20260815_add_oauth'
down_revision: Union[str, Sequence[str], None] = 'da8d4c46fb92'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema - add OAuth fields."""
    op.add_column('users', sa.Column('oauth_provider', sa.String(length=50), nullable=True))
    op.add_column('users', sa.Column('oauth_id', sa.String(length=255), nullable=True))
    op.add_column('users', sa.Column('oauth_email', sa.String(length=255), nullable=True))


def downgrade() -> None:
    """Downgrade schema - remove OAuth fields."""
    op.drop_column('users', 'oauth_email')
    op.drop_column('users', 'oauth_id')
    op.drop_column('users', 'oauth_provider')
