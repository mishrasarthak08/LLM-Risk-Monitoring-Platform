"""Harden SECURITY DEFINER functions, search_path, PUBLIC schema ACLs, and separated runtime grants.

Revision ID: 0005_privilege_separation
Revises: 0004_worker_rls_and_bootstrap
Create Date: 2026-12-14 04:30:00.000000
"""
from typing import Sequence, Union

from alembic import op
from backend.app.core.db_roles import harden_db_functions_and_privileges

revision: str = "0005_privilege_separation"
down_revision: Union[str, Sequence[str], None] = "0004_worker_rls_and_bootstrap"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    harden_db_functions_and_privileges(bind)


def downgrade() -> None:
    pass
