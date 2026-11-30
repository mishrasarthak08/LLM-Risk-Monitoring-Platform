"""
VERITAS AI — Regression Suite & CI Gatekeeper Router
"""
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.core.database import get_db
from backend.app.models.tenant import Project, User
from backend.app.models.regression import RegressionRun
from backend.app.models.evaluator import EvaluationRun
from backend.app.schemas.regression import RegressionRunRequest, RegressionRunOut, SuiteEvalRequest
from backend.app.services.regression_service import execute_regression_run, execute_suite_evaluation
from backend.app.providers.factory import get_llm_provider
from backend.app.api.deps import get_current_project, get_current_user

router = APIRouter(prefix="/regressions", tags=["Regression Testing & CI Gatekeeper"])


@router.get("", response_model=List[RegressionRunOut])
def list_regression_runs(
    project: Project = Depends(get_current_project),
    db: Session = Depends(get_db)
):
    return db.query(RegressionRun).filter(
        RegressionRun.project_id == project.id
    ).order_by(desc(RegressionRun.created_at)).all()


@router.post("/run", response_model=RegressionRunOut)
async def trigger_regression_run(
    req: RegressionRunRequest,
    project: Project = Depends(get_current_project),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    provider = get_llm_provider()
    actor_email = current_user.email if current_user else "ci_pipeline@bank.com"
    try:
        run = await execute_regression_run(
            db=db,
            project_id=project.id,
            baseline_prompt_version_id=req.baseline_prompt_version_id,
            candidate_prompt_version_id=req.candidate_prompt_version_id,
            dataset_version_id=req.dataset_version_id,
            evaluator_version_id=req.evaluator_version_id,
            provider=provider,
            trigger=req.trigger,
            ci_run_url=req.ci_run_url,
            actor_email=actor_email
        )
        return run
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/evaluations")
def list_suite_evaluations(
    project: Project = Depends(get_current_project),
    db: Session = Depends(get_db)
):
    runs = db.query(EvaluationRun).filter(
        EvaluationRun.project_id == project.id
    ).order_by(desc(EvaluationRun.created_at)).limit(20).all()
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


@router.post("/evaluate-suite")
async def run_suite_evaluation(
    req: SuiteEvalRequest,
    project: Project = Depends(get_current_project),
    db: Session = Depends(get_db)
):
    provider = get_llm_provider()
    try:
        return await execute_suite_evaluation(
            db=db,
            project_id=project.id,
            dataset_version_id=req.dataset_version_id,
            provider=provider,
            prompt_version_id=req.prompt_version_id,
            name=req.name,
            evaluator_type=req.evaluator_type,
            dimensions=req.dimensions
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/{run_id}", response_model=RegressionRunOut)
def get_regression_run_detail(
    run_id: uuid.UUID,
    project: Project = Depends(get_current_project),
    db: Session = Depends(get_db)
):
    run = db.query(RegressionRun).filter(
        RegressionRun.project_id == project.id,
        RegressionRun.id == run_id
    ).first()
    if not run:
        raise HTTPException(status_code=404, detail="Regression run not found.")
    return run
