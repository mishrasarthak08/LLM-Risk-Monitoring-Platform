"""
VERITAS AI — Projects & API Keys Router
"""
import uuid
import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.rls import set_rls_organization_context
from backend.app.core.security import generate_api_key
from backend.app.models.tenant import Project, APIKey, User, ALLOWED_API_KEY_SCOPES
from backend.app.schemas.tenant import ProjectCreate, ProjectOut, APIKeyCreate, APIKeyOut
from backend.app.schemas.trace import TraceOut
from backend.app.services.trace_service import ingest_trace
from backend.app.services.audit_service import record_audit_event
from backend.app.api.deps import get_current_user, get_active_org_roles

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=List[ProjectOut])
def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org_roles = get_active_org_roles(current_user, db)
    return (
        db.query(Project)
        .filter(
            Project.organization_id.in_(list(org_roles.keys())),
            Project.is_active == True,
        )
        .order_by(Project.created_at.asc())
        .all()
    )


@router.post("", response_model=ProjectOut)
def create_project(
    project_in: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    org_roles = get_active_org_roles(current_user, db)
    admin_org_ids = [org_id for org_id, role in org_roles.items() if role in ("OWNER", "ADMIN")]
    if not admin_org_ids:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only organization OWNER or ADMIN users can create projects.",
        )
    org_id = admin_org_ids[0]

    slug = project_in.slug
    if db.query(Project).filter(Project.organization_id == org_id, Project.slug == slug).first():
        slug = f"{slug}-{uuid.uuid4().hex[:6]}"

    proj = Project(
        id=uuid.uuid4(),
        organization_id=org_id,
        name=project_in.name,
        slug=slug,
        description=project_in.description,
    )
    db.add(proj)
    db.commit()
    db.refresh(proj)
    return proj


def _get_accessible_project(
    db: Session,
    project_id: uuid.UUID,
    current_user: User,
    allowed_roles: tuple[str, ...] = ("OWNER", "ADMIN", "MEMBER", "VIEWER"),
) -> Project:
    org_roles = get_active_org_roles(current_user, db)
    proj = (
        db.query(Project)
        .filter(
            Project.id == project_id,
            Project.organization_id.in_(list(org_roles.keys())),
            Project.is_active == True,
        )
        .first()
    )
    if not proj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")

    role = org_roles.get(proj.organization_id)
    if role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient role permissions for this project operation.",
        )
    set_rls_organization_context(db, [proj.organization_id])
    return proj


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_accessible_project(db, project_id, current_user, allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))


@router.get("/{project_id}/api-keys", response_model=List[APIKeyOut])
def list_project_api_keys(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_accessible_project(db, project_id, current_user, allowed_roles=("OWNER", "ADMIN"))
    return db.query(APIKey).filter(APIKey.project_id == project_id).order_by(APIKey.created_at.desc()).all()


@router.post("/{project_id}/api-keys", response_model=APIKeyOut)
def create_project_api_key(
    project_id: uuid.UUID,
    key_in: APIKeyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_accessible_project(db, project_id, current_user, allowed_roles=("OWNER", "ADMIN"))

    scopes = key_in.scopes if key_in.scopes is not None else ["traces:write", "traces:read"]
    expires_at = None
    if key_in.expires_in_days is not None:
        expires_at = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=key_in.expires_in_days)

    raw_key, prefix, hashed = generate_api_key()
    api_key = APIKey(
        id=uuid.uuid4(),
        project_id=project_id,
        name=key_in.name,
        key_prefix=prefix,
        hashed_key=hashed,
        scopes=scopes,
        is_active=True,
        expires_at=expires_at,
    )
    db.add(api_key)
    db.flush()
    record_audit_event(
        db=db,
        project_id=project_id,
        actor_email=current_user.email,
        event_type="API_KEY_CREATED",
        payload={"key_id": str(api_key.id), "key_prefix": prefix, "scopes": scopes},
        commit=False,
    )
    db.commit()
    db.refresh(api_key)

    out = APIKeyOut.model_validate(api_key)
    out.raw_key = raw_key
    return out


@router.delete("/{project_id}/api-keys/{key_id}")
def revoke_project_api_key(
    project_id: uuid.UUID,
    key_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _get_accessible_project(db, project_id, current_user, allowed_roles=("OWNER", "ADMIN"))
    key_record = db.query(APIKey).filter(APIKey.id == key_id, APIKey.project_id == project_id).first()
    if not key_record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API Key not found.")
    key_record.is_active = False
    record_audit_event(
        db=db,
        project_id=project_id,
        actor_email=current_user.email,
        event_type="API_KEY_REVOKED",
        payload={"key_id": str(key_id), "key_prefix": key_record.key_prefix},
        commit=False,
    )
    db.commit()
    return {"status": "REVOKED", "key_id": str(key_id)}


@router.post("/{project_id}/test-event", response_model=TraceOut)
def send_test_event(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proj = _get_accessible_project(db, project_id, current_user, allowed_roles=("OWNER", "ADMIN", "MEMBER"))

    trace = ingest_trace(
        db=db,
        project_id=proj.id,
        feature_name="onboarding_verification",
        input_payload={"message": "VERITAS AI connectivity handshake test event.", "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat()},
        output_text="Handshake confirmed. Your application is successfully integrated with VERITAS AI.",
        trace_type="test",
        model_name="veritas-handshake-v1",
        input_tokens=42,
        output_tokens=18,
        latency_ms=115,
        status="SUCCESS",
        spans_data=[
            {
                "name": "connectivity_handshake",
                "span_type": "handshake",
                "latency_ms": 115,
                "tokens": 60,
            }
        ],
    )
    return trace
