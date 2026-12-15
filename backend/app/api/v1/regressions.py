"""
VERITAS AI — Regression Suite & CI Gatekeeper Router
"""
import uuid
import logging
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.core.database import get_db
from backend.app.models.regression import RegressionRun
from backend.app.models.evaluator import EvaluationRun
from backend.app.schemas.regression import RegressionRunRequest, RegressionRunOut, SuiteEvalRequest
from backend.app.services.regression_service import execute_regression_run, execute_suite_evaluation
from backend.app.providers.factory import get_llm_provider
from backend.app.api.deps import ProjectAuthContext, require_project_access
from backend.app.core.rate_limit import rate_limit_dependency

logger = logging.getLogger("veritas.api.regressions")
router = APIRouter(prefix="/regressions", tags=["Regression Testing & CI Gatekeeper"])

require_reg_read = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))
require_eval_write = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER"))
require_reg_gate = require_project_access(
    allowed_roles=("OWNER", "ADMIN"),
    allowed_api_scopes=("ci:run",),
)
eval_limiter = rate_limit_dependency("eval_run", max_requests=10, window_seconds=60)


@router.get("", response_model=List[RegressionRunOut])
def list_regression_runs(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ctx: ProjectAuthContext = Depends(require_reg_read),
    db: Session = Depends(get_db),
):
    return (
        db.query(RegressionRun)
        .filter(RegressionRun.project_id == ctx.project.id)
        .order_by(desc(RegressionRun.created_at))
        .offset(offset)
        .limit(limit)
        .all()
    )


@router.post("/run", response_model=RegressionRunOut, dependencies=[Depends(eval_limiter)])
async def trigger_regression_run(
    req: RegressionRunRequest,
    ctx: ProjectAuthContext = Depends(require_reg_gate),
    db: Session = Depends(get_db),
):
    provider = get_llm_provider()
    try:
        return await execute_regression_run(
            db=db,
            project_id=ctx.project.id,
            baseline_prompt_version_id=req.baseline_prompt_version_id,
            candidate_prompt_version_id=req.candidate_prompt_version_id,
            dataset_version_id=req.dataset_version_id,
            evaluator_version_id=req.evaluator_version_id,
            provider=provider,
            trigger=req.trigger,
            ci_run_url=req.ci_run_url,
            actor_email=ctx.actor_email,
        )
    except LookupError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(e))
    except Exception:
        logger.exception("Unhandled error during regression run for project %s", ctx.project.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Regression execution failed due to an internal error.",
        )


@router.get("/evaluations")
def list_suite_evaluations(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    ctx: ProjectAuthContext = Depends(require_reg_read),
    db: Session = Depends(get_db),
):
    runs = (
        db.query(EvaluationRun)
        .filter(EvaluationRun.project_id == ctx.project.id)
        .order_by(desc(EvaluationRun.created_at))
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": str(r.id),
            "name": r.name,
            "status": r.status,
            "total_cases": r.total_cases,
            "passed_cases": r.passed_cases,
            "failed_cases": r.failed_cases,
            "summary_metrics": r.summary_metrics,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in runs
    ]


@router.post("/evaluate-suite", dependencies=[Depends(eval_limiter)])
async def run_suite_evaluation(
    req: SuiteEvalRequest,
    ctx: ProjectAuthContext = Depends(require_eval_write),
    db: Session = Depends(get_db),
):
    provider = get_llm_provider()
    try:
        return await execute_suite_evaluation(
            db=db,
            project_id=ctx.project.id,
            dataset_version_id=req.dataset_version_id,
            provider=provider,
            prompt_version_id=req.prompt_version_id,
            name=req.name,
            evaluator_type=req.evaluator_type,
            dimensions=req.dimensions,
        )
    except LookupError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(e))
    except Exception:
        logger.exception("Unhandled error during suite evaluation for project %s", ctx.project.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Suite evaluation failed due to an internal error.",
        )


@router.get("/{run_id}", response_model=RegressionRunOut)
def get_regression_run_detail(
    run_id: uuid.UUID,
    ctx: ProjectAuthContext = Depends(require_reg_read),
    db: Session = Depends(get_db),
):
    run = (
        db.query(RegressionRun)
        .filter(RegressionRun.project_id == ctx.project.id, RegressionRun.id == run_id)
        .first()
    )
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Regression run not found.")
    return run
