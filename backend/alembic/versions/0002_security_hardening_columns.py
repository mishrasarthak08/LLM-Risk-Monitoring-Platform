"""Security hardening schema updates: API key scopes/expiry, revoked JWTs, composite indexes.

Revision ID: 0002_security_hardening
Revises: 0001_initial
Create Date: 2026-12-04 00:01:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from backend.app.models.base import GUID

revision: str = "0002_security_hardening"
down_revision: Union[str, Sequence[str], None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("api_keys", sa.Column("scopes", sa.JSON(), nullable=True))
    op.add_column("api_keys", sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True))

    op.create_table(
        "revoked_tokens",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("jti", sa.String(length=64), nullable=False),
        sa.Column("user_id", GUID(), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_revoked_tokens_created_at", "revoked_tokens", ["created_at"], unique=False)
    op.create_index("ix_revoked_tokens_expires_at", "revoked_tokens", ["expires_at"], unique=False)
    op.create_index("ix_revoked_tokens_jti", "revoked_tokens", ["jti"], unique=True)

    op.create_index(
        "ix_regression_runs_project_created",
        "regression_runs",
        ["project_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_evaluation_runs_project_created",
        "evaluation_runs",
        ["project_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_drift_events_project_created",
        "drift_events",
        ["project_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_drift_events_project_status",
        "drift_events",
        ["project_id", "triage_status"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_drift_events_project_status", table_name="drift_events")
    op.drop_index("ix_drift_events_project_created", table_name="drift_events")
    op.drop_index("ix_evaluation_runs_project_created", table_name="evaluation_runs")
    op.drop_index("ix_regression_runs_project_created", table_name="regression_runs")

    op.drop_table("revoked_tokens")

    with op.batch_alter_table("api_keys") as batch_op:
        batch_op.drop_column("expires_at")
        batch_op.drop_column("scopes")
