"""add message read status and fix created timestamp default

Revision ID: c73f9b0d1852
Revises: b26e8a5c9271
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "c73f9b0d1852"
down_revision: Union[str, Sequence[str], None] = "b26e8a5c9271"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("messages", "created_at", server_default=sa.text("now()"))
    op.add_column("messages", sa.Column("read_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("messages", "read_at")
    op.alter_column("messages", "created_at", server_default=None)
