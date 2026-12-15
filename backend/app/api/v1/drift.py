"""
VERITAS AI — Statistical Drift Detection Router
"""
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.core.database import get_db
from backend.app.models.drift import DriftEvent
from backend.app.schemas.drift import DriftEventOut, DriftTriageUpdateRequest
from backend.app.services.drift_service import evaluate_production_drift, update_drift_triage
from backend.app.api.deps import ProjectAuthContext, require_project_access

router = APIRouter(prefix="/drift", tags=["Production Drift Monitoring"])

require_drift_read = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))
require_drift_write = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER"))


@router.get("/events", response_model=List[DriftEventOut])
def list_drift_events(
    status_filter: Optional[str] = Query(None, alias="status", max_length=50),
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ctx: ProjectAuthContext = Depends(require_drift_read),
    db: Session = Depends(get_db),
):
    query = db.query(DriftEvent).filter(DriftEvent.project_id == ctx.project.id)
    if status_filter:
        query = query.filter(DriftEvent.triage_status == status_filter)
    return query.order_by(desc(DriftEvent.window_start)).offset(offset).limit(limit).all()


@router.post("/evaluate", response_model=List[DriftEventOut])
def trigger_drift_evaluation(
    feature_name: str = Query("credit_memo_v1", min_length=1, max_length=100),
    rolling_hours: int = Query(24, ge=1, le=720),
    ctx: ProjectAuthContext = Depends(require_drift_write),
    db: Session = Depends(get_db),
):
    return evaluate_production_drift(
        db=db,
        project_id=ctx.project.id,
        feature_name=feature_name,
        rolling_hours=rolling_hours,
    )


@router.patch("/events/{event_id}/triage", response_model=DriftEventOut)
def triage_drift_event(
    event_id: uuid.UUID,
    triage_req: DriftTriageUpdateRequest,
    ctx: ProjectAuthContext = Depends(require_drift_write),
    db: Session = Depends(get_db),
):
    try:
        return update_drift_triage(
            db=db,
            project_id=ctx.project.id,
            event_id=event_id,
            new_status=triage_req.new_status,
            notes=triage_req.notes,
            author_email=ctx.actor_email,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))

