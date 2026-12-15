"""Add worker SECURITY DEFINER project enumerator and conditional veritas_app RLS grants.

Revision ID: 0004_worker_rls_and_bootstrap
Revises: 0003_auth_lifecycle_and_rls
Create Date: 2026-12-14 01:00:00.000000
"""
from typing import Sequence, Union

from alembic import op

revision: str = "0004_worker_rls_and_bootstrap"
down_revision: Union[str, Sequence[str], None] = "0003_auth_lifecycle_and_rls"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(
            """
            CREATE OR REPLACE FUNCTION list_active_project_orgs()
            RETURNS TABLE(project_id uuid, organization_id uuid)
            LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
                SELECT p.id, p.organization_id
                FROM projects p
                JOIN organizations o ON o.id = p.organization_id
                WHERE p.is_active = true
                  AND o.is_active = true
                ORDER BY p.created_at ASC;
            $$;
            """
        )
        op.execute(
            """
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_app') THEN
                    GRANT USAGE ON SCHEMA public TO veritas_app;
                    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO veritas_app;
                    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO veritas_app;
                    GRANT EXECUTE ON FUNCTION list_active_project_orgs() TO veritas_app;
                    GRANT EXECUTE ON FUNCTION resolve_api_key_org_id(text) TO veritas_app;
                    GRANT EXECUTE ON FUNCTION app_current_org_ids() TO veritas_app;
                END IF;
            END
            $$;
            """
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("DROP FUNCTION IF EXISTS list_active_project_orgs()")
