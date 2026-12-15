"""
VERITAS AI — Security, Cryptography, and Authentication Layer
Uses bcrypt for password hashing, PyJWT with strict claims & key rotation, and HMAC-SHA256 for API keys.
"""
import hashlib
import hmac
import secrets
import uuid
import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional, Any
import jwt
from jwt import InvalidTokenError

from backend.app.core.config import settings


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        plain_bytes = plain_password.encode("utf-8")
        if len(plain_bytes) > 72:
            return False
        return bcrypt.checkpw(plain_bytes, hashed_password.encode("utf-8"))
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    raw = password.encode("utf-8")
    if len(raw) > 72:
        raise ValueError("Password exceeds bcrypt 72-byte maximum length.")
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(raw, salt).decode("utf-8")


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode = {
        **data,
        "iat": now,
        "nbf": now,
        "exp": expire,
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "jti": str(data.get("jti") or uuid.uuid4()),
        "type": "access",
    }
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(user_id: str, email: str, expires_delta: Optional[timedelta] = None) -> str:
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.REFRESH_TOKEN_EXPIRE_MINUTES))
    to_encode = {
        "sub": user_id,
        "email": email,
        "iat": now,
        "nbf": now,
        "exp": expire,
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "jti": str(uuid.uuid4()),
        "type": "refresh",
    }
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str, expected_type: str = "access") -> Optional[dict]:
    """
    Verifies a JWT under strict HS256 allowlist, required claims (exp/iat/iss/aud/sub/jti),
    and zero-downtime key rotation via SECRET_KEY_PREVIOUS.
    """
    keys = [settings.SECRET_KEY]
    if settings.SECRET_KEY_PREVIOUS:
        keys.append(settings.SECRET_KEY_PREVIOUS)

    for key in keys:
        try:
            payload = jwt.decode(
                token,
                key,
                algorithms=[settings.ALGORITHM],
                audience=settings.JWT_AUDIENCE,
                issuer=settings.JWT_ISSUER,
                options={"require": ["exp", "iat", "iss", "aud", "sub", "jti"]},
            )
            if payload.get("type") != expected_type:
                return None
            return payload
        except InvalidTokenError:
            continue
    return None


def decode_access_token(token: str) -> Optional[dict]:
    return decode_token(token, expected_type="access")


def decode_refresh_token(token: str) -> Optional[dict]:
    return decode_token(token, expected_type="refresh")


def hash_api_key(raw_key: str) -> str:
    """Computes keyed HMAC-SHA256 digest of a raw API key using server pepper."""
    return hmac.new(
        settings.API_KEY_PEPPER.encode("utf-8"),
        raw_key.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def generate_api_key(prefix: str = "vai_live_") -> tuple[str, str, str]:
    token = secrets.token_urlsafe(32)
    raw_key = f"{prefix}{token}"
    key_prefix = raw_key[:12]
    hashed_key = hash_api_key(raw_key)
    return raw_key, key_prefix, hashed_key


def compute_sha256(content: Any) -> str:
    if isinstance(content, str):
        data = content.encode("utf-8")
    elif isinstance(content, bytes):
        data = content
    else:
        import json
        data = json.dumps(content, sort_keys=True).encode("utf-8")
    return hashlib.sha256(data).hexdigest()
