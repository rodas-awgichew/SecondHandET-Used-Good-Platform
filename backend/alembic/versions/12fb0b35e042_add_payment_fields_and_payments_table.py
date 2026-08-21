"""add payment fields and payments table

Revision ID: 12fb0b35e042
Revises: 14504e7b5e77
Create Date: 2026-08-20 19:49:20.919995

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '12fb0b35e042'
down_revision: Union[str, Sequence[str], None] = '14504e7b5e77'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    conn = op.get_bind()

    # 1. Safely create custom PostgreSQL enums if they don't already exist
    conn.execute(sa.text("""
        DO $$ BEGIN
            CREATE TYPE listing_tier_enum AS ENUM ('basic', 'featured');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """))

    conn.execute(sa.text("""
        DO $$ BEGIN
            CREATE TYPE listing_payment_status_enum AS ENUM ('pending', 'paid', 'failed');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """))

    conn.execute(sa.text("""
        DO $$ BEGIN
            CREATE TYPE payment_status_enum AS ENUM ('pending', 'success', 'failed');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """))

    # Define PostgreSQL-specific ENUM objects with create_type=False so SQLAlchemy never tries to recreate them
    tier_enum = postgresql.ENUM('basic', 'featured', name='listing_tier_enum', create_type=False)
    listing_payment_enum = postgresql.ENUM('pending', 'paid', 'failed', name='listing_payment_status_enum', create_type=False)
    payment_enum = postgresql.ENUM('pending', 'success', 'failed', name='payment_status_enum', create_type=False)

    # 2. Create payments table using the safe enums
    op.create_table('payments',
    sa.Column('listing_id', sa.UUID(), nullable=True),
    sa.Column('user_id', sa.UUID(), nullable=True),
    sa.Column('tx_ref', sa.String(length=100), nullable=False),
    sa.Column('chapa_ref_id', sa.String(length=100), nullable=True),
    sa.Column('tier', tier_enum, nullable=False),
    sa.Column('amount', sa.Numeric(precision=12, scale=2), nullable=False),
    sa.Column('currency', sa.String(length=3), nullable=False),
    sa.Column('status', payment_enum, nullable=False),
    sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['listing_id'], ['listings.id'], ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_payments_tx_ref'), 'payments', ['tx_ref'], unique=True)
    
    # 3. Drop favorites table if it exists
    try:
        op.drop_index(op.f('ix_favorites_listing_id'), table_name='favorites')
        op.drop_index(op.f('ix_favorites_user_id'), table_name='favorites')
        op.drop_table('favorites')
    except Exception:
        pass

    # 4. Add columns to listings safely with defaults
    op.add_column('listings', sa.Column('tier', tier_enum, nullable=True, server_default='basic'))
    op.add_column('listings', sa.Column('payment_status', listing_payment_enum, nullable=True, server_default='pending'))
    op.add_column('listings', sa.Column('featured_until', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('listings', 'featured_until')
    op.drop_column('listings', 'payment_status')
    op.drop_column('listings', 'tier')
    
    op.drop_index(op.f('ix_payments_tx_ref'), table_name='payments')
    op.drop_table('payments')

    # Drop enums on downgrade
    conn = op.get_bind()
    conn.execute(sa.text("DROP TYPE IF EXISTS listing_tier_enum;"))
    conn.execute(sa.text("DROP TYPE IF EXISTS listing_payment_status_enum;"))
    conn.execute(sa.text("DROP TYPE IF EXISTS payment_status_enum;"))