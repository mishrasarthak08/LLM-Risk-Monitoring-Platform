"""
VERITAS AI — Authentication Router
Enforces rate limiting, anti-enumeration registration, HttpOnly session + CSRF cookies,
refresh-token rotation, and jti revocation on logout.
"""
import datetime
import re
import secrets
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.rate_limit import rate_limit_dependency
from backend.app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_access_token,
    decode_refresh_token,
    get_password_hash,
    hash_api_key,
    verify_password,
)
from backend.app.core.totp import generate_totp_secret, get_totp_uri, verify_totp_code
from backend.app.models.tenant import AuthActionToken, Membership, Organization, RevokedToken, User
from backend.app.schemas.tenant import (
    EmailTokenRequest,
    ForgotPasswordRequest,
    MFACodeRequest,
    MFADisableRequest,
    MFASetupOut,
    ResetPasswordRequest,
    Token,
    UserCreate,
    UserOut,
)
from backend.app.api.deps import _as_utc, _extract_token_from_request, _enforce_csrf_for_cookie, get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])

auth_login_limiter = rate_limit_dependency("auth_login", max_requests=10, window_seconds=60)
auth_register_limiter = rate_limit_dependency("auth_register", max_requests=5, window_seconds=60)
auth_recovery_limiter = rate_limit_dependency("auth_recovery", max_requests=5, window_seconds=60)


def _issue_action_token(
    db: Session,
    user_id: uuid.UUID,
    token_type: str,
    ttl_minutes: int,
) -> str:
    now = datetime.datetime.now(datetime.timezone.utc)
    # Invalidate prior unused tokens of same type for this user
    db.query(AuthActionToken).filter(
        AuthActionToken.user_id == user_id,
        AuthActionToken.token_type == token_type,
        AuthActionToken.used_at.is_(None),
    ).update({"used_at": now}, synchronize_session=False)

    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_api_key(raw_token)
    db.add(
        AuthActionToken(
            id=uuid.uuid4(),
            user_id=user_id,
            token_type=token_type,
            token_hash=token_hash,
            expires_at=now + datetime.timedelta(minutes=ttl_minutes),
        )
    )
    return raw_token


def _set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    is_secure = settings.ENVIRONMENT.lower() != "development"
    csrf_token = secrets.token_urlsafe(24)
    response.set_cookie(
        key="veritas_session",
        value=access_token,
        httponly=True,
        secure=is_secure,
        samesite="lax",
        path="/",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="veritas_refresh",
        value=refresh_token,
        httponly=True,
        secure=is_secure,
        samesite="lax",
        path=f"{settings.API_V1_PREFIX}/auth",
        max_age=settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="veritas_csrf",
        value=csrf_token,
        httponly=False,
        secure=is_secure,
        samesite="lax",
        path="/",
        max_age=settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60,
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie("veritas_session", path="/")
    response.delete_cookie("veritas_refresh", path=f"{settings.API_V1_PREFIX}/auth")
    response.delete_cookie("veritas_csrf", path="/")


def _revoke_token_jti(db: Session, payload: Optional[dict]) -> None:
    if not payload or not payload.get("jti"):
        return
    jti = str(payload["jti"])
    if db.query(RevokedToken.id).filter(RevokedToken.jti == jti).first():
        return
    exp_ts = payload.get("exp")
    expires_at = (
        datetime.datetime.fromtimestamp(exp_ts, tz=datetime.timezone.utc)
        if isinstance(exp_ts, (int, float))
        else datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=7)
    )
    user_uuid = None
    if payload.get("sub"):
        try:
            user_uuid = uuid.UUID(str(payload["sub"]))
        except (ValueError, TypeError):
            user_uuid = None
    db.add(RevokedToken(id=uuid.uuid4(), jti=jti, user_id=user_uuid, expires_at=expires_at))


@router.post("/register", response_model=Token, dependencies=[Depends(auth_register_limiter)])
def register_user(user_in: UserCreate, response: Response, db: Session = Depends(get_db)):
    normalized_email = user_in.email.strip().lower()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        # Uniform non-enumerating registration error
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to complete registration with the provided details.",
        )

    base_slug = re.sub(r"[^a-z0-9]+", "-", user_in.organization_name.lower()).strip("-") or "org"
    slug = base_slug
    if db.query(Organization).filter(Organization.slug == slug).first():
        slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"

    org = Organization(id=uuid.uuid4(), name=user_in.organization_name, slug=slug)
    db.add(org)

    user = User(
        id=uuid.uuid4(),
        email=normalized_email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        is_active=True,
    )
    db.add(user)

    membership = Membership(
        id=uuid.uuid4(),
        organization_id=org.id,
        user_id=user.id,
        role="OWNER",
    )
    db.add(membership)
    db.commit()
    db.refresh(user)

    access_token = create_access_token({"sub": str(user.id), "email": user.email})
    refresh_token = create_refresh_token(str(user.id), user.email)
    _set_auth_cookies(response, access_token, refresh_token)
    return {"access_token": access_token, "token_type": "bearer", "user": user}


@router.post("/login", response_model=Token, dependencies=[Depends(auth_login_limiter)])
def login_for_access_token(
    request: Request,
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    normalized_email = form_data.username.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()
    if not user or not user.is_active or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.mfa_enabled:
        mfa_code = request.headers.get("X-MFA-Code") or request.query_params.get("otp") or ""
        if not user.mfa_secret or not verify_totp_code(user.mfa_secret, mfa_code):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="MFA verification code required.",
                headers={"WWW-Authenticate": "Bearer", "X-MFA-Required": "true"},
            )

    access_token = create_access_token({"sub": str(user.id), "email": user.email})
    refresh_token = create_refresh_token(str(user.id), user.email)
    _set_auth_cookies(response, access_token, refresh_token)
    return {"access_token": access_token, "token_type": "bearer", "user": user}


@router.post("/refresh", response_model=Token, dependencies=[Depends(auth_login_limiter)])
def refresh_session(request: Request, response: Response, db: Session = Depends(get_db)):
    refresh_raw = request.cookies.get("veritas_refresh")
    if not refresh_raw:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing.")
    _enforce_csrf_for_cookie(request)

    payload = decode_refresh_token(refresh_raw)
    if not payload or not payload.get("sub") or not payload.get("jti"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token.")

    try:
        user_uuid = uuid.UUID(str(payload["sub"]))
    except (ValueError, TypeError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject.")

    user_q = db.query(User).filter(User.id == user_uuid)
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        user_q = user_q.with_for_update()
    user = user_q.first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive.")

    jti = str(payload["jti"])
    if db.query(RevokedToken.id).filter(RevokedToken.jti == jti).first():
        # Reuse of a rotated/revoked refresh token indicates compromise -> revoke all user sessions
        user.token_valid_after = datetime.datetime.now(datetime.timezone.utc)
        db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token reuse detected. All sessions invalidated.",
        )

    if user.token_valid_after is not None:
        iat_raw = payload.get("iat")
        if not isinstance(iat_raw, (int, float)) or datetime.datetime.fromtimestamp(iat_raw, tz=datetime.timezone.utc) < _as_utc(user.token_valid_after):
            _clear_auth_cookies(response)
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh session has been invalidated.")

    # Rotate refresh token atomically; handle concurrent JTI insert race cleanly
    _revoke_token_jti(db, payload)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        locked_user = db.query(User).filter(User.id == user_uuid).first()
        if locked_user:
            locked_user.token_valid_after = datetime.datetime.now(datetime.timezone.utc)
            db.commit()
        _clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token reuse detected. All sessions invalidated.",
        )

    new_access = create_access_token({"sub": str(user.id), "email": user.email})
    new_refresh = create_refresh_token(str(user.id), user.email)
    _set_auth_cookies(response, new_access, new_refresh)
    return {"access_token": new_access, "token_type": "bearer", "user": user}


@router.post("/logout")
def logout_session(request: Request, response: Response, db: Session = Depends(get_db)):
    auth_header = request.headers.get("authorization")
    bearer = auth_header[7:].strip() if auth_header and auth_header.lower().startswith("bearer ") else None
    raw_access, via_cookie = _extract_token_from_request(request, bearer)
    if via_cookie:
        _enforce_csrf_for_cookie(request)

    if raw_access:
        _revoke_token_jti(db, decode_access_token(raw_access))
    refresh_raw = request.cookies.get("veritas_refresh")
    if refresh_raw:
        _revoke_token_jti(db, decode_refresh_token(refresh_raw))
    db.commit()

    _clear_auth_cookies(response)
    return {"status": "logged_out"}


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/request-verification", dependencies=[Depends(auth_recovery_limiter)])
def request_email_verification(
    body: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    normalized_email = body.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email, User.is_active == True).first()
    if user and not user.email_verified:
        _issue_action_token(db, user.id, "email_verify", ttl_minutes=60 * 24)
        db.commit()
    return {"status": "If the account exists and is unverified, a verification link has been sent."}


@router.post("/verify-email")
def verify_email(
    body: EmailTokenRequest,
    db: Session = Depends(get_db),
):
    now = datetime.datetime.now(datetime.timezone.utc)
    token_hash = hash_api_key(body.token.strip())
    record = (
        db.query(AuthActionToken)
        .filter(
            AuthActionToken.token_hash == token_hash,
            AuthActionToken.token_type == "email_verify",
        )
        .first()
    )
    if not record or record.used_at is not None or _as_utc(record.expires_at) <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired verification token.")

    user = db.query(User).filter(User.id == record.user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification token.")

    user.email_verified = True
    record.used_at = now
    db.commit()
    return {"status": "email_verified"}


@router.post("/forgot-password", dependencies=[Depends(auth_recovery_limiter)])
def forgot_password(
    body: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    normalized_email = body.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email, User.is_active == True).first()
    if user:
        _issue_action_token(db, user.id, "password_reset", ttl_minutes=30)
        db.commit()
    return {"status": "If an account with that email exists, password reset instructions have been sent."}


@router.post("/reset-password", dependencies=[Depends(auth_recovery_limiter)])
def reset_password(
    body: ResetPasswordRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    now = datetime.datetime.now(datetime.timezone.utc)
    token_hash = hash_api_key(body.token.strip())
    record = (
        db.query(AuthActionToken)
        .filter(
            AuthActionToken.token_hash == token_hash,
            AuthActionToken.token_type == "password_reset",
        )
        .first()
    )
    if not record or record.used_at is not None or _as_utc(record.expires_at) <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired password reset token.")

    user = db.query(User).filter(User.id == record.user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid password reset token.")

    user.hashed_password = get_password_hash(body.new_password)
    user.token_valid_after = now
    record.used_at = now
    db.commit()
    _clear_auth_cookies(response)
    return {"status": "password_reset"}


@router.post("/mfa/setup", response_model=MFASetupOut)
def setup_mfa(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    secret = generate_totp_secret()
    current_user.mfa_secret = secret
    current_user.mfa_enabled = False
    db.commit()
    return {"secret": secret, "otpauth_uri": get_totp_uri(secret, current_user.email)}


@router.post("/mfa/enable")
def enable_mfa(
    body: MFACodeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.mfa_secret:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="MFA setup has not been initiated.")
    if not verify_totp_code(current_user.mfa_secret, body.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid MFA verification code.")
    current_user.mfa_enabled = True
    db.commit()
    return {"status": "mfa_enabled"}


@router.post("/mfa/disable")
def disable_mfa(
    body: MFADisableRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.mfa_enabled or not current_user.mfa_secret:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="MFA is not enabled.")
    if not verify_password(body.password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect password.")
    if not verify_totp_code(current_user.mfa_secret, body.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid MFA verification code.")

    current_user.mfa_enabled = False
    current_user.mfa_secret = None
    current_user.token_valid_after = datetime.datetime.now(datetime.timezone.utc)
    db.commit()
    return {"status": "mfa_disabled"}
