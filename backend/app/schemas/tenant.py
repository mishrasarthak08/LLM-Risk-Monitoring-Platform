"""
VERITAS AI — Tenant, Auth, and Project Schemas
"""
import uuid
import datetime
from typing import Optional, List
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
from backend.app.models.tenant import ALLOWED_API_KEY_SCOPES


class UserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(..., min_length=12, max_length=72)
    full_name: str = Field(..., min_length=1, max_length=120)
    organization_name: str = Field(default="Workspace", min_length=1, max_length=120)

    @field_validator("password")
    @classmethod
    def check_bcrypt_byte_limit(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password cannot exceed 72 UTF-8 bytes.")
        return v


class UserLogin(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=72)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    is_active: bool
    email_verified: bool = False
    mfa_enabled: bool = False


class EmailTokenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str = Field(..., min_length=16, max_length=256)


class ForgotPasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr


class ResetPasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=12, max_length=72)

    @field_validator("new_password")
    @classmethod
    def check_bcrypt_byte_limit(cls, v: str) -> str:
        if len(v.encode("utf-8")) > 72:
            raise ValueError("Password cannot exceed 72 UTF-8 bytes.")
        return v


class MFACodeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(..., min_length=6, max_length=12)


class MFADisableRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(..., min_length=6, max_length=12)
    password: str = Field(..., min_length=1, max_length=72)


class MFASetupOut(BaseModel):
    secret: str
    otpauth_uri: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    slug: str = Field(..., min_length=1, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: Optional[str] = Field(default=None, max_length=1000)


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    name: str
    slug: str
    description: Optional[str]
    is_active: bool
    created_at: datetime.datetime


class APIKeyCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    scopes: Optional[List[str]] = Field(default=None)
    expires_in_days: Optional[int] = Field(default=90, ge=1, le=365)

    @field_validator("scopes")
    @classmethod
    def validate_scopes(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is None:
            return None
        if not v:
            raise ValueError("API key must declare at least one valid scope.")
        invalid = [s for s in v if s not in ALLOWED_API_KEY_SCOPES]
        if invalid:
            raise ValueError(f"Unsupported API key scopes: {', '.join(invalid)}. Allowed: {', '.join(ALLOWED_API_KEY_SCOPES)}")
        return list(dict.fromkeys(v))


class APIKeyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    key_prefix: str
    raw_key: Optional[str] = None  # Only returned upon creation
    scopes: Optional[List[str]] = None
    is_active: bool = True
    expires_at: Optional[datetime.datetime] = None
    created_at: datetime.datetime
    last_used_at: Optional[datetime.datetime] = None
