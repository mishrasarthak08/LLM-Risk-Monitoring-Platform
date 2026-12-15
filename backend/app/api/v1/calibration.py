"""
VERITAS AI — Judge Calibration & Human Annotation Router
"""
import uuid
import logging
from typing import List, Dict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.core.database import get_db
from backend.app.models.calibration import CalibrationRun
from backend.app.schemas.drift import HumanAnnotationCreate, CalibrationRunOut
from backend.app.services.calibration_service import record_human_annotation, execute_calibration_run
from backend.app.api.deps import ProjectAuthContext, require_project_access

logger = logging.getLogger("veritas.api.calibration")
router = APIRouter(prefix="/calibration", tags=["Judge Calibration & Agreement"])

require_cal_read = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))
require_cal_annotate = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER"))
require_cal_admin = require_project_access(allowed_roles=("OWNER", "ADMIN"))


@router.post("/annotations")
def add_human_annotation(
    anno_in: HumanAnnotationCreate,
    ctx: ProjectAuthContext = Depends(require_cal_annotate),
    db: Session = Depends(get_db),
):
    try:
        anno = record_human_annotation(
            db=db,
            project_id=ctx.project.id,
            annotator_email=ctx.actor_email,
            dimension=anno_in.dimension,
            human_score=anno_in.human_score,
            trace_id=anno_in.trace_id,
            dataset_case_id=anno_in.dataset_case_id,
            notes=anno_in.notes,
        )
        return {"id": str(anno.id), "status": "recorded"}
    except LookupError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(e))


@router.post("/run", response_model=CalibrationRunOut)
def run_calibration(
    evaluator_version_id: uuid.UUID,
    dimension_pairs: Dict[str, Dict[str, List[float]]],
    ctx: ProjectAuthContext = Depends(require_cal_admin),
    db: Session = Depends(get_db),
):
    try:
        return execute_calibration_run(
            db=db,
            project_id=ctx.project.id,
            evaluator_version_id=evaluator_version_id,
            dimension_pairs=dimension_pairs,
            author_email=ctx.actor_email,
        )
    except LookupError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(e))
    except Exception:
        logger.exception("Unhandled error during calibration run for project %s", ctx.project.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Calibration run failed due to an internal error.",
        )


@router.get("/history", response_model=List[CalibrationRunOut])
def get_calibration_history(
    ctx: ProjectAuthContext = Depends(require_cal_read),
    db: Session = Depends(get_db),
):
    return (
        db.query(CalibrationRun)
        .filter(CalibrationRun.project_id == ctx.project.id)
        .order_by(desc(CalibrationRun.created_at))
        .limit(100)
        .all()
    )
