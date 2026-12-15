"""
VERITAS AI — PostgreSQL Row-Level Security (RLS) Context Helpers
Sets transaction-scoped tenant organization context (SET LOCAL via set_config(..., true))
so pooled connections never leak tenant context across requests.
"""
import uuid
from typing import Iterable, List, Optional, Tuple
from sqlalchemy import event, text
from sqlalchemy.orm import Session
from backend.app.models.tenant import Project

_RLS_SESSION_KEY = "_veritas_rls_org_ids_csv"


@event.listens_for(Session, "after_begin")
def _reapply_rls_on_new_transaction(session: Session, transaction, connection) -> None:
    """
    Re-applies this Session's authorized organization scope whenever a new PostgreSQL
    transaction begins within the same authenticated Session (e.g. post-commit db.refresh).
    Connection pools remain isolated because every GUC binding is strictly transaction-local.
    """
    if connection.dialect.name != "postgresql":
        return
    csv_ids = session.info.get(_RLS_SESSION_KEY)
    if csv_ids is None:
        return
    connection.execute(
        text("SELECT pg_catalog.set_config('app.current_organization_ids', :org_ids, true)"),
        {"org_ids": csv_ids},
    )


@event.listens_for(Session, "after_soft_rollback")
def _clear_rls_on_rollback(session: Session, previous_transaction) -> None:
    """Prevent rolled-back transactions from retaining stale authorized org context on the Session."""
    session.info.pop(_RLS_SESSION_KEY, None)


def clear_rls_organization_context(db: Session) -> None:
    """Clears stored RLS organization context from Session state on teardown or role switch."""
    db.info.pop(_RLS_SESSION_KEY, None)
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql" and db.in_transaction() and db.is_active:
        try:
            db.execute(text("SELECT pg_catalog.set_config('app.current_organization_ids', '', true)"))
        except Exception:
            pass


def set_rls_organization_context(db: Session, organization_ids: Iterable[uuid.UUID]) -> None:
    """Binds transaction-local PostgreSQL GUC `app.current_organization_ids` across this Session."""
    bind = db.get_bind()
    if bind is None or bind.dialect.name != "postgresql":
        return
    unique_ids = sorted({str(uuid.UUID(str(oid))) for oid in organization_ids if oid})
    csv_ids = ",".join(unique_ids)
    db.info[_RLS_SESSION_KEY] = csv_ids
    db.execute(
        text("SELECT pg_catalog.set_config('app.current_organization_ids', :org_ids, true)"),
        {"org_ids": csv_ids},
    )


def resolve_api_key_organization_id(db: Session, hashed_key: str) -> Optional[uuid.UUID]:
    """
    Safely resolves the single organization_id owning an active hashed API key
    via the PostgreSQL SECURITY DEFINER function before RLS context is bound.
    """
    bind = db.get_bind()
    if bind is None or bind.dialect.name != "postgresql":
        return None
    row = db.execute(
        text("SELECT resolve_api_key_org_id(:hkey)"),
        {"hkey": hashed_key},
    ).scalar()
    if row is None:
        return None
    return row if isinstance(row, uuid.UUID) else uuid.UUID(str(row))


def list_active_project_org_pairs(
    db: Session,
    project_id: Optional[uuid.UUID] = None,
) -> List[Tuple[uuid.UUID, uuid.UUID]]:
    """
    Enumerates active (project_id, organization_id) pairs cleanly under PostgreSQL RLS
    via SECURITY DEFINER `list_active_project_orgs()` so system workers can bind tenant
    context per project before querying tenant-isolated tables.
    """
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        rows = db.execute(
            text("SELECT project_id, organization_id FROM list_active_project_orgs()")
        ).fetchall()
        pairs: List[Tuple[uuid.UUID, uuid.UUID]] = []
        for pid, oid in rows:
            p_uuid = pid if isinstance(pid, uuid.UUID) else uuid.UUID(str(pid))
            o_uuid = oid if isinstance(oid, uuid.UUID) else uuid.UUID(str(oid))
            if project_id is None or p_uuid == project_id:
                pairs.append((p_uuid, o_uuid))
        return pairs

    query = db.query(Project.id, Project.organization_id).filter(Project.is_active == True)
    if project_id is not None:
        query = query.filter(Project.id == project_id)
    return [(pid, oid) for pid, oid in query.all()]
