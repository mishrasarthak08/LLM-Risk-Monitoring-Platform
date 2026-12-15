"""
VERITAS AI — Prompts & Version Registry Router
"""
import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.models.prompt import Prompt
from backend.app.schemas.prompt import (
    PromptCreate,
    PromptOut,
    PromptVersionCreate,
    PromptVersionOut,
    DiffRequest,
    DiffOut,
)
from backend.app.services.prompt_service import (
    create_or_get_prompt,
    create_prompt_version,
    diff_prompt_versions,
    publish_prompt_version,
)
from backend.app.api.deps import ProjectAuthContext, require_project_access

router = APIRouter(prefix="/prompts", tags=["Prompt Registry"])

require_prompt_read = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))
require_prompt_write = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER"))
require_prompt_admin = require_project_access(allowed_roles=("OWNER", "ADMIN"))


@router.get("", response_model=List[PromptOut])
def list_prompts(
    ctx: ProjectAuthContext = Depends(require_prompt_read),
    db: Session = Depends(get_db),
):
    return db.query(Prompt).filter(Prompt.project_id == ctx.project.id).all()


@router.post("", response_model=PromptOut)
def create_prompt(
    prompt_in: PromptCreate,
    ctx: ProjectAuthContext = Depends(require_prompt_write),
    db: Session = Depends(get_db),
):
    return create_or_get_prompt(
        db=db,
        project_id=ctx.project.id,
        name=prompt_in.name,
        slug=prompt_in.slug,
        description=prompt_in.description,
    )


@router.get("/{prompt_id}", response_model=PromptOut)
def get_prompt_detail(
    prompt_id: uuid.UUID,
    ctx: ProjectAuthContext = Depends(require_prompt_read),
    db: Session = Depends(get_db),
):
    prompt = (
        db.query(Prompt)
        .filter(Prompt.project_id == ctx.project.id, Prompt.id == prompt_id)
        .first()
    )
    if not prompt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prompt not found.")
    return prompt


@router.post("/{prompt_id}/versions", response_model=PromptVersionOut)
def create_version(
    prompt_id: uuid.UUID,
    ver_in: PromptVersionCreate,
    ctx: ProjectAuthContext = Depends(require_prompt_write),
    db: Session = Depends(get_db),
):
    if ver_in.publish and ctx.role not in ("OWNER", "ADMIN"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only OWNER or ADMIN users can publish a production prompt version.",
        )

    try:
        return create_prompt_version(
            db=db,
            project_id=ctx.project.id,
            prompt_id=prompt_id,
            prompt_template=ver_in.prompt_template,
            author_email=ctx.actor_email,
            template_variables=ver_in.template_variables,
            system_instruction=ver_in.system_instruction,
            change_summary=ver_in.change_summary,
            version_label=ver_in.version_label,
            publish=ver_in.publish,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/diff", response_model=DiffOut)
def diff_versions(
    diff_req: DiffRequest,
    ctx: ProjectAuthContext = Depends(require_prompt_read),
    db: Session = Depends(get_db),
):
    try:
        return diff_prompt_versions(
            db=db,
            project_id=ctx.project.id,
            version_a_id=diff_req.version_a_id,
            version_b_id=diff_req.version_b_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))


@router.post("/{prompt_id}/versions/{version_id}/publish", response_model=PromptVersionOut)
def publish_version(
    prompt_id: uuid.UUID,
    version_id: uuid.UUID,
    ctx: ProjectAuthContext = Depends(require_prompt_admin),
    db: Session = Depends(get_db),
):
    try:
        return publish_prompt_version(
            db=db,
            project_id=ctx.project.id,
            prompt_id=prompt_id,
            version_id=version_id,
            actor_email=ctx.actor_email,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
