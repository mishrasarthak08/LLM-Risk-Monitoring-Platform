"""
VERITAS AI — Cryptographic Audit Trail Router
"""
from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.core.database import get_db
from backend.app.models.audit import AuditEvent
from backend.app.schemas.drift import AuditEventOut, AuditVerifyOut
from backend.app.services.audit_service import verify_audit_chain
from backend.app.api.deps import ProjectAuthContext, require_project_access

router = APIRouter(prefix="/audit", tags=["Cryptographic Audit Ledger"])

require_audit_read = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))


@router.get("/events", response_model=List[AuditEventOut])
def list_audit_events(
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ctx: ProjectAuthContext = Depends(require_audit_read),
    db: Session = Depends(get_db),
):
    return (
        db.query(AuditEvent)
        .filter(AuditEvent.project_id == ctx.project.id)
        .order_by(desc(AuditEvent.sequence_number))
        .offset(offset)
        .limit(limit)
        .all()
    )


@router.get("/verify", response_model=AuditVerifyOut)
def verify_audit_integrity(
    ctx: ProjectAuthContext = Depends(require_audit_read),
    db: Session = Depends(get_db),
):
    return verify_audit_chain(db=db, project_id=ctx.project.id)

