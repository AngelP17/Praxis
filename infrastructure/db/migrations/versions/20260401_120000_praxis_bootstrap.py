"""Bootstrap Praxis operational tables.

Revision ID: 20260401_120000
Revises:
Create Date: 2026-04-01 12:00:00
"""

from alembic import op
import sqlalchemy as sa


revision = "20260401_120000"
down_revision = None
branch_labels = None
depends_on = None


# init_db() creates missing tables from the models before this runs, so every
# step here first checks what is already there.
def _create_table(name: str, ddl: str) -> None:
    if not sa.inspect(op.get_bind()).has_table(name):
        op.execute(ddl)


def _add_ticket_columns(*columns: sa.Column) -> None:
    existing = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("tickets")}
    for column in columns:
        if column.name not in existing:
            op.add_column("tickets", column)


def upgrade() -> None:
    _add_ticket_columns(
        sa.Column("clean_summary", sa.Text()),
        sa.Column("source_hash", sa.String(length=64)),
        sa.Column("site_id", sa.String(length=100)),
        sa.Column("asset_id", sa.Integer()),
        sa.Column("resolved_at", sa.DateTime()),
        sa.Column("source_system", sa.String(length=50), server_default="legacy"),
        sa.Column("is_active", sa.Boolean(), server_default=sa.true()),
    )

    _create_table(
        "assets",
        """
        CREATE TABLE assets (
            id SERIAL PRIMARY KEY,
            asset_name VARCHAR(255) NOT NULL,
            asset_type VARCHAR(100),
            site_id VARCHAR(100),
            criticality VARCHAR(20),
            owner_team VARCHAR(100),
            dependency_json JSON
        )
        """,
    )
    _create_table(
        "incidents",
        """
        CREATE TABLE incidents (
            id SERIAL PRIMARY KEY,
            incident_key VARCHAR(50) UNIQUE NOT NULL,
            title VARCHAR(255) NOT NULL,
            status VARCHAR(50) DEFAULT 'open',
            root_cause_hypothesis VARCHAR(100),
            site_scope VARCHAR(255),
            asset_scope VARCHAR(255),
            business_impact_score DOUBLE PRECISION DEFAULT 0,
            confidence DOUBLE PRECISION DEFAULT 0,
            opened_at TIMESTAMP DEFAULT NOW(),
            closed_at TIMESTAMP
        )
        """,
    )
    _create_table(
        "decision_records",
        """
        CREATE TABLE decision_records (
            id SERIAL PRIMARY KEY,
            ticket_id INTEGER NOT NULL,
            incident_id INTEGER,
            decision_ts TIMESTAMP DEFAULT NOW(),
            feature_snapshot_json JSON,
            severity_score DOUBLE PRECISION DEFAULT 0,
            urgency_score DOUBLE PRECISION DEFAULT 0,
            business_impact_score DOUBLE PRECISION DEFAULT 0,
            sla_risk_score DOUBLE PRECISION DEFAULT 0,
            recurrence_score DOUBLE PRECISION DEFAULT 0,
            dependency_criticality_score DOUBLE PRECISION DEFAULT 0,
            actionability_score DOUBLE PRECISION DEFAULT 0,
            uncertainty_penalty DOUBLE PRECISION DEFAULT 0,
            priority_score DOUBLE PRECISION DEFAULT 0,
            root_cause_hypothesis VARCHAR(100),
            confidence_score DOUBLE PRECISION DEFAULT 0,
            decision_version VARCHAR(20) DEFAULT 'v1',
            rule_version VARCHAR(20) DEFAULT 'rules-2024-Q1',
            model_version VARCHAR(20),
            explanation_json JSON
        )
        """,
    )
    _create_table(
        "recommendations",
        """
        CREATE TABLE recommendations (
            id SERIAL PRIMARY KEY,
            decision_record_id INTEGER NOT NULL,
            rank INTEGER NOT NULL,
            action_type VARCHAR(50) NOT NULL,
            action_label VARCHAR(255) NOT NULL,
            rationale VARCHAR(500),
            risk_level VARCHAR(20) DEFAULT 'low',
            expected_benefit VARCHAR(255),
            confidence DOUBLE PRECISION DEFAULT 0,
            requires_approval BOOLEAN DEFAULT FALSE,
            recommended_runbook_id VARCHAR(50),
            status VARCHAR(20) DEFAULT 'proposed'
        )
        """,
    )
    _create_table(
        "ticket_events",
        """
        CREATE TABLE ticket_events (
            id SERIAL PRIMARY KEY,
            ticket_id INTEGER NOT NULL,
            event_type VARCHAR(50) NOT NULL,
            event_ts TIMESTAMP DEFAULT NOW(),
            actor_type VARCHAR(20) NOT NULL,
            actor_id VARCHAR(100),
            payload_json JSON,
            source_hash VARCHAR(64)
        )
        """,
    )
    _create_table(
        "operator_feedback",
        """
        CREATE TABLE operator_feedback (
            id SERIAL PRIMARY KEY,
            recommendation_id INTEGER NOT NULL,
            ticket_id INTEGER NOT NULL,
            feedback_type VARCHAR(30) NOT NULL,
            feedback_note VARCHAR(500),
            feedback_ts TIMESTAMP DEFAULT NOW(),
            operator_id VARCHAR(100)
        )
        """,
    )
    _create_table(
        "audit_records",
        """
        CREATE TABLE audit_records (
            id SERIAL PRIMARY KEY,
            entity_type VARCHAR(30) NOT NULL,
            entity_id VARCHAR(50) NOT NULL,
            snapshot_ts TIMESTAMP NOT NULL,
            snapshot_json JSON NOT NULL,
            version_tag VARCHAR(30),
            reason VARCHAR(100)
        )
        """,
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS audit_records")
    op.execute("DROP TABLE IF EXISTS operator_feedback")
    op.execute("DROP TABLE IF EXISTS ticket_events")
    op.execute("DROP TABLE IF EXISTS recommendations")
    op.execute("DROP TABLE IF EXISTS decision_records")
    op.execute("DROP TABLE IF EXISTS incidents")
    op.execute("DROP TABLE IF EXISTS assets")
