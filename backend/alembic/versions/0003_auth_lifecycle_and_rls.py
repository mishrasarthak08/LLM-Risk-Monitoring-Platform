"""Add auth lifecycle columns/table and PostgreSQL Row-Level Security (RLS) policies.

Revision ID: 0003_auth_lifecycle_and_rls
Revises: 0002_security_hardening
Create Date: 2026-12-04 19:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from backend.app.models.base import GUID

revision: str = "0003_auth_lifecycle_and_rls"
down_revision: Union[str, Sequence[str], None] = "0002_security_hardening"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_DIRECT_PROJECT_TABLES = (
    "api_keys",
    "audit_events",
    "datasets",
    "drift_events",
    "drift_reference_distributions",
    "gate_policies",
    "model_configs",
    "prompts",
    "rubrics",
    "evaluators",
    "traces",
    "calibration_runs",
    "evaluation_runs",
    "human_annotations",
    "regression_runs",
)

_CHILD_PROJECT_JOINS = (
    ("prompt_versions", "prompts", "prompt_id"),
    ("dataset_versions", "datasets", "dataset_id"),
    ("evaluator_versions", "evaluators", "evaluator_id"),
    ("evaluation_results", "evaluation_runs", "evaluation_run_id"),
    ("regression_case_results", "regression_runs", "regression_run_id"),
    ("calibration_dimension_scores", "calibration_runs", "calibration_run_id"),
    ("drift_triage_logs", "drift_events", "drift_event_id"),
    ("spans", "traces", "trace_id"),
)


def upgrade() -> None:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    user_cols = {c["name"] for c in insp.get_columns("users")}

    if "email_verified" not in user_cols:
        op.add_column("users", sa.Column("email_verified", sa.Boolean(), server_default=sa.false(), nullable=False))
    if "mfa_enabled" not in user_cols:
        op.add_column("users", sa.Column("mfa_enabled", sa.Boolean(), server_default=sa.false(), nullable=False))
    if "mfa_secret" not in user_cols:
        op.add_column("users", sa.Column("mfa_secret", sa.String(length=64), nullable=True))
    if "token_valid_after" not in user_cols:
        op.add_column("users", sa.Column("token_valid_after", sa.DateTime(timezone=True), nullable=True))

    if not insp.has_table("auth_action_tokens"):
        op.create_table(
            "auth_action_tokens",
            sa.Column("id", GUID(), nullable=False),
            sa.Column("user_id", GUID(), nullable=False),
            sa.Column("token_type", sa.String(length=32), nullable=False),
            sa.Column("token_hash", sa.String(length=64), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_auth_action_tokens_created_at", "auth_action_tokens", ["created_at"], unique=False)
        op.create_index("ix_auth_action_tokens_expires_at", "auth_action_tokens", ["expires_at"], unique=False)
        op.create_index("ix_auth_action_tokens_token_hash", "auth_action_tokens", ["token_hash"], unique=True)
        op.create_index("ix_auth_action_tokens_token_type", "auth_action_tokens", ["token_type"], unique=False)
        op.create_index("ix_auth_action_tokens_user_id", "auth_action_tokens", ["user_id"], unique=False)

    if bind.dialect.name == "postgresql":
        op.execute(
            """
            CREATE OR REPLACE FUNCTION app_current_org_ids() RETURNS uuid[]
            LANGUAGE sql STABLE AS $$
                SELECT COALESCE(
                    string_to_array(NULLIF(current_setting('app.current_organization_ids', true), ''), ',')::uuid[],
                    ARRAY[]::uuid[]
                );
            $$;
            """
        )
        op.execute(
            """
            CREATE OR REPLACE FUNCTION resolve_api_key_org_id(p_hashed_key text) RETURNS uuid
            LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
                SELECT p.organization_id
                FROM api_keys ak
                JOIN projects p ON p.id = ak.project_id
                JOIN organizations o ON o.id = p.organization_id
                WHERE ak.hashed_key = p_hashed_key
                  AND ak.is_active = true
                  AND p.is_active = true
                  AND o.is_active = true
                LIMIT 1;
            $$;
            """
        )

        # projects table
        op.execute("ALTER TABLE projects ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE projects FORCE ROW LEVEL SECURITY")
        op.execute(
            """
            CREATE POLICY projects_tenant_isolation ON projects
                USING (organization_id = ANY(app_current_org_ids()))
                WITH CHECK (organization_id = ANY(app_current_org_ids()));
            """
        )

        # direct project_id tables
        for tbl in _DIRECT_PROJECT_TABLES:
            op.execute(f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY")
            op.execute(f"ALTER TABLE {tbl} FORCE ROW LEVEL SECURITY")
            op.execute(
                f"""
                CREATE POLICY {tbl}_tenant_isolation ON {tbl}
                    USING (
                        EXISTS (
                            SELECT 1 FROM projects p
                            WHERE p.id = {tbl}.project_id
                              AND p.organization_id = ANY(app_current_org_ids())
                        )
                    )
                    WITH CHECK (
                        EXISTS (
                            SELECT 1 FROM projects p
                            WHERE p.id = {tbl}.project_id
                              AND p.organization_id = ANY(app_current_org_ids())
                        )
                    );
                """
            )

        # 2-hop child tables
        for tbl, parent_tbl, fk_col in _CHILD_PROJECT_JOINS:
            op.execute(f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY")
            op.execute(f"ALTER TABLE {tbl} FORCE ROW LEVEL SECURITY")
            op.execute(
                f"""
                CREATE POLICY {tbl}_tenant_isolation ON {tbl}
                    USING (
                        EXISTS (
                            SELECT 1 FROM {parent_tbl} par
                            JOIN projects p ON p.id = par.project_id
                            WHERE par.id = {tbl}.{fk_col}
                              AND p.organization_id = ANY(app_current_org_ids())
                        )
                    )
                    WITH CHECK (
                        EXISTS (
                            SELECT 1 FROM {parent_tbl} par
                            JOIN projects p ON p.id = par.project_id
                            WHERE par.id = {tbl}.{fk_col}
                              AND p.organization_id = ANY(app_current_org_ids())
                        )
                    );
                """
            )

        # 3-hop dataset_cases -> dataset_versions -> datasets -> projects
        op.execute("ALTER TABLE dataset_cases ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE dataset_cases FORCE ROW LEVEL SECURITY")
        op.execute(
            """
            CREATE POLICY dataset_cases_tenant_isolation ON dataset_cases
                USING (
                    EXISTS (
                        SELECT 1 FROM dataset_versions dv
                        JOIN datasets d ON d.id = dv.dataset_id
                        JOIN projects p ON p.id = d.project_id
                        WHERE dv.id = dataset_cases.dataset_version_id
                          AND p.organization_id = ANY(app_current_org_ids())
                    )
                )
                WITH CHECK (
                    EXISTS (
                        SELECT 1 FROM dataset_versions dv
                        JOIN datasets d ON d.id = dv.dataset_id
                        JOIN projects p ON p.id = d.project_id
                        WHERE dv.id = dataset_cases.dataset_version_id
                          AND p.organization_id = ANY(app_current_org_ids())
                    )
                );
            """
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP POLICY IF EXISTS dataset_cases_tenant_isolation ON dataset_cases")
        op.execute("ALTER TABLE dataset_cases DISABLE ROW LEVEL SECURITY")

        for tbl, _, _ in reversed(_CHILD_PROJECT_JOINS):
            op.execute(f"DROP POLICY IF EXISTS {tbl}_tenant_isolation ON {tbl}")
            op.execute(f"ALTER TABLE {tbl} DISABLE ROW LEVEL SECURITY")

        for tbl in reversed(_DIRECT_PROJECT_TABLES):
            op.execute(f"DROP POLICY IF EXISTS {tbl}_tenant_isolation ON {tbl}")
            op.execute(f"ALTER TABLE {tbl} DISABLE ROW LEVEL SECURITY")

        op.execute("DROP POLICY IF EXISTS projects_tenant_isolation ON projects")
        op.execute("ALTER TABLE projects DISABLE ROW LEVEL SECURITY")
        op.execute("DROP FUNCTION IF EXISTS resolve_api_key_org_id(text)")
        op.execute("DROP FUNCTION IF EXISTS app_current_org_ids()")

    op.drop_table("auth_action_tokens")
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("token_valid_after")
        batch_op.drop_column("mfa_secret")
        batch_op.drop_column("mfa_enabled")
        batch_op.drop_column("email_verified")
