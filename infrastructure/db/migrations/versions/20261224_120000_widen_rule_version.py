"""Widen decision_records.rule_version so the engine's policy version fits.

Revision ID: 20261224_120000
Revises: 20260527_120000
Create Date: 2026-12-24 12:00:00
"""

from alembic import op
import sqlalchemy as sa


revision = "20261224_120000"
down_revision = "20260527_120000"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # SQLite does not enforce VARCHAR lengths and cannot alter a column in place.
    if op.get_bind().dialect.name != "sqlite":
        op.alter_column("decision_records", "rule_version", type_=sa.String(length=64))


def downgrade() -> None:
    # Rows written since the upgrade hold longer values, so the width stays.
    pass
