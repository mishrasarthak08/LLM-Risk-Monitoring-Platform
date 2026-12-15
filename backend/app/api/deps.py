"""
VERITAS AI — FastAPI Dependency Injection & Authorization Layer
Fail-closed authentication, project scoping, RBAC enforcement, and scoped API keys.
"""
import uuid
import datetime
import secrets
from dataclasses import dataclass, field
from typing import Optional, Literal, Iterable
from fastapi import Depends, HTTPException, status, Header, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.rls import resolve_api_key_organization_id, set_rls_organization_context
from backend.app.core.security import decode_access_token, hash_api_key
from backend.app.models.tenant import User, Project, APIKey, Membership, Organization, RevokedToken

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)
UNSAFE_HTTP_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


@dataclass
class ProjectAuthContext:
    """Resolved and verified tenant, actor, role, and API-key scope context."""

    project: Project
    organization_id: uuid.UUID
    auth_type: Literal["jwt", "api_key"]
    actor_email: str
    user: Optional[User] = None
    role: Optional[str] = None
    api_key: Optional[APIKey] = None
    scopes: set[str] = field(default_factory=set)


def _as_utc(dt: datetime.datetime) -> datetime.datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=datetime.timezone.utc)
    return dt.astimezone(datetime.timezone.utc)


def _extract_token_from_request(
    request: Request,
    bearer_token: Optional[str],
) -> tuple[Optional[str], bool]:
    """Extracts JWT from Authorization header first, falling back to HttpOnly cookie."""
    if bearer_token:
        return bearer_token.strip(), False
    cookie_token = request.cookies.get("veritas_session")
    if cookie_token:
        return cookie_token.strip(), True
    return None, False


def _enforce_csrf_for_cookie(request: Request) -> None:
    if request.method.upper() not in UNSAFE_HTTP_METHODS:
        return
    csrf_cookie = request.cookies.get("veritas_csrf")
    csrf_header = request.headers.get("X-CSRF-Token")
    if not csrf_cookie or not csrf_header or not secrets.compare_digest(csrf_cookie, csrf_header):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Missing or invalid CSRF token.",
        )


def _authenticate_user_token(token: str, db: Session) -> User:
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id_raw = payload.get("sub")
    if not user_id_raw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        user_uuid = uuid.UUID(str(user_id_raw))
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    jti = payload.get("jti")
    if jti:
        revoked = db.query(RevokedToken.id).filter(RevokedToken.jti == str(jti)).first()
        if revoked:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication session has been revoked.",
                headers={"WWW-Authenticate": "Bearer"},
            )

    user = db.query(User).filter(User.id == user_uuid).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.token_valid_after is not None:
        iat_raw = payload.get("iat")
        if not isinstance(iat_raw, (int, float)):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication session has been invalidated.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        iat_dt = datetime.datetime.fromtimestamp(iat_raw, tz=datetime.timezone.utc)
        if iat_dt < _as_utc(user.token_valid_after):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication session has been invalidated.",
                headers={"WWW-Authenticate": "Bearer"},
            )
    return user


def get_current_user(
    request: Request,
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Fail-closed human authentication dependency (JWT Bearer or HttpOnly cookie)."""
    raw_token, via_cookie = _extract_token_from_request(request, token)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if via_cookie:
        _enforce_csrf_for_cookie(request)
    return _authenticate_user_token(raw_token, db)


def get_active_org_roles(current_user: User, db: Session) -> dict[uuid.UUID, str]:
    """Returns organization_id -> role mapping for active organizations, or raises 403 if empty."""
    rows = (
        db.query(Membership.organization_id, Membership.role)
        .join(Organization, Organization.id == Membership.organization_id)
        .filter(Membership.user_id == current_user.id, Organization.is_active == True)
        .all()
    )
    if not rows:
        set_rls_organization_context(db, [])
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Active organization membership is required.",
        )
    org_roles = {org_id: role for org_id, role in rows}
    set_rls_organization_context(db, org_roles.keys())
    return org_roles


def _authenticate_api_key(raw_key: str, db: Session) -> ProjectAuthContext:
    cleaned = raw_key.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key.",
        )

    hashed = hash_api_key(cleaned)
    resolved_org_id = resolve_api_key_organization_id(db, hashed)
    if resolved_org_id is not None:
        set_rls_organization_context(db, [resolved_org_id])

    key_record = (
        db.query(APIKey)
        .join(Project, Project.id == APIKey.project_id)
        .join(Organization, Organization.id == Project.organization_id)
        .filter(
            APIKey.hashed_key == hashed,
            APIKey.is_active == True,
            Project.is_active == True,
            Organization.is_active == True,
        )
        .first()
    )
    if not key_record:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked API key.",
        )

    now_utc = datetime.datetime.now(datetime.timezone.utc)
    if key_record.expires_at is not None and _as_utc(key_record.expires_at) <= now_utc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="API key has expired.",
        )

    # Flush throttled usage timestamp lazily without committing inside a read dependency
    if key_record.last_used_at is None or (now_utc - _as_utc(key_record.last_used_at)) > datetime.timedelta(minutes=5):
        key_record.last_used_at = now_utc

    raw_scopes = key_record.scopes if key_record.scopes is not None else ["traces:write", "traces:read"]
    return ProjectAuthContext(
        project=key_record.project,
        organization_id=key_record.project.organization_id,
        auth_type="api_key",
        actor_email=f"apikey:{key_record.key_prefix}@veritas.internal",
        api_key=key_record,
        scopes=set(raw_scopes),
    )


def resolve_project_context(
    request: Request,
    x_project_id: Optional[str] = Header(None, alias="X-Project-ID"),
    x_api_key: Optional[str] = Header(None, alias="X-API-Key"),
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> ProjectAuthContext:
    """
    Fail-closed project context resolver.
    Accepts either X-API-Key OR authenticated user session/JWT, never silently falling back.
    """
    if x_api_key is not None:
        return _authenticate_api_key(x_api_key, db)

    raw_token, via_cookie = _extract_token_from_request(request, token)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if via_cookie:
        _enforce_csrf_for_cookie(request)

    user = _authenticate_user_token(raw_token, db)
    org_roles = get_active_org_roles(user, db)
    allowed_org_ids = list(org_roles.keys())

    if x_project_id is not None:
        try:
            p_uuid = uuid.UUID(x_project_id.strip())
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid X-Project-ID header format.",
            )
        project = (
            db.query(Project)
            .filter(
                Project.id == p_uuid,
                Project.organization_id.in_(allowed_org_ids),
                Project.is_active == True,
            )
            .first()
        )
        if not project:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found.")
    else:
        project = (
            db.query(Project)
            .filter(
                Project.organization_id.in_(allowed_org_ids),
                Project.is_active == True,
            )
            .order_by(Project.created_at.asc())
            .first()
        )
        if not project:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active projects found in your organization.",
            )

    # Narrow PostgreSQL transaction-local RLS strictly to the resolved project's organization
    set_rls_organization_context(db, [project.organization_id])

    return ProjectAuthContext(
        project=project,
        organization_id=project.organization_id,
        auth_type="jwt",
        actor_email=user.email,
        user=user,
        role=org_roles[project.organization_id],
    )


def require_project_access(
    allowed_roles: Iterable[str] = ("OWNER", "ADMIN", "MEMBER", "VIEWER"),
    allowed_api_scopes: Iterable[str] = (),
):
    """Dependency factory enforcing RBAC role checks for humans and scope checks for API keys."""
    role_set = set(allowed_roles)
    scope_set = set(allowed_api_scopes)

    def _dependency(ctx: ProjectAuthContext = Depends(resolve_project_context)) -> ProjectAuthContext:
        if ctx.auth_type == "api_key":
            if not scope_set or not (ctx.scopes & scope_set):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="API key lacks required scope for this operation.",
                )
            return ctx

        if ctx.role not in role_set:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient role permissions for this operation.",
            )
        return ctx

    return _dependency


def get_current_project(ctx: ProjectAuthContext = Depends(resolve_project_context)) -> Project:
    """Compatibility helper returning the verified active Project."""
    return ctx.project
