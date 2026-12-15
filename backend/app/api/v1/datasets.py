"""
VERITAS AI — Benchmark Datasets Router
"""
import json
import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.models.dataset import Dataset
from backend.app.schemas.dataset import DatasetCreate, DatasetOut, DatasetVersionOut
from backend.app.services.dataset_service import (
    MAX_JSONL_BYTES,
    create_or_get_dataset,
    import_dataset_version_from_jsonl,
)
from backend.app.api.deps import ProjectAuthContext, require_project_access
from backend.app.core.rate_limit import rate_limit_dependency

router = APIRouter(prefix="/datasets", tags=["Benchmark Datasets"])

require_dataset_read = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))
require_dataset_write = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER"))
dataset_import_limiter = rate_limit_dependency("dataset_import", max_requests=20, window_seconds=60)


@router.get("", response_model=List[DatasetOut])
def list_datasets(
    ctx: ProjectAuthContext = Depends(require_dataset_read),
    db: Session = Depends(get_db),
):
    return db.query(Dataset).filter(Dataset.project_id == ctx.project.id).all()


@router.post("", response_model=DatasetOut)
def create_dataset(
    dataset_in: DatasetCreate,
    ctx: ProjectAuthContext = Depends(require_dataset_write),
    db: Session = Depends(get_db),
):
    return create_or_get_dataset(
        db=db,
        project_id=ctx.project.id,
        name=dataset_in.name,
        slug=dataset_in.slug,
        description=dataset_in.description,
    )


@router.get("/{dataset_id}", response_model=DatasetOut)
def get_dataset_detail(
    dataset_id: uuid.UUID,
    ctx: ProjectAuthContext = Depends(require_dataset_read),
    db: Session = Depends(get_db),
):
    ds = (
        db.query(Dataset)
        .filter(Dataset.project_id == ctx.project.id, Dataset.id == dataset_id)
        .first()
    )
    if not ds:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found.")
    return ds


@router.post("/{dataset_id}/import-jsonl", response_model=DatasetVersionOut, dependencies=[Depends(dataset_import_limiter)])
async def import_jsonl_endpoint(
    dataset_id: uuid.UUID,
    request: Request,
    change_summary: str = Query("Imported test cases", max_length=500),
    ctx: ProjectAuthContext = Depends(require_dataset_write),
    db: Session = Depends(get_db),
):
    raw_bytes = await request.body()
    if len(raw_bytes) > MAX_JSONL_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Dataset import exceeds maximum allowed size ({MAX_JSONL_BYTES} bytes).",
        )
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Request body cannot be empty.",
        )

    try:
        raw_text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Dataset payload must be valid UTF-8 text.",
        )

    content_type = (request.headers.get("content-type") or "").lower()
    jsonl_content = raw_text
    effective_summary = change_summary
    if content_type.startswith("application/json"):
        try:
            body_obj = json.loads(raw_text)
        except json.JSONDecodeError as e:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=f"Invalid JSON request body: {e.msg}",
            )
        if not isinstance(body_obj, dict) or not isinstance(body_obj.get("jsonl_content"), str):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="JSON payload must include string field 'jsonl_content'.",
            )
        jsonl_content = body_obj["jsonl_content"]
        if isinstance(body_obj.get("change_summary"), str) and body_obj["change_summary"].strip():
            effective_summary = body_obj["change_summary"].strip()[:500]

    try:
        return import_dataset_version_from_jsonl(
            db=db,
            project_id=ctx.project.id,
            dataset_id=dataset_id,
            jsonl_content=jsonl_content,
            author_email=ctx.actor_email,
            change_summary=effective_summary,
        )
    except LookupError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(e))
