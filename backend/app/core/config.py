"""
VERITAS AI — Core Configuration & Environment Settings
Enforces strong secrets, safe origins, timeouts, and production deployment invariants.
"""
import secrets
from typing import Annotated, List, Optional, Union
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

_WEAK_SECRET_SENTINELS = frozenset({
    "",
    "changeme",
    "secret",
    "dev-secret",
    "09d25e094faa6ca2556c818166b7a9563b93f7099f6f0f4caa6cf63b88e8d3e7",
})


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    PROJECT_NAME: str = "VERITAS AI"
    VERSION: str = "2.0.0"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: str = "development"

    # Signing & Key Material (never hardcoded for production)
    SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(48))
    SECRET_KEY_PREVIOUS: Optional[str] = None
    API_KEY_PEPPER: str = Field(default="veritas-local-dev-pepper-not-for-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days (rotating)
    JWT_ISSUER: str = "veritas-ai"
    JWT_AUDIENCE: str = "veritas-api"

    # Database
    DATABASE_URL: str = "postgresql+psycopg2://localhost:5432/veritas_ai_dev"
    DATABASE_CONNECT_TIMEOUT: int = 10
    DATABASE_STATEMENT_TIMEOUT_MS: int = 15000
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20
    DATABASE_POOL_TIMEOUT: int = 15
    DATABASE_POOL_RECYCLE: int = 1800
    SQL_ECHO: bool = False

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def fix_database_url(cls, v: str) -> str:
        if not v or (isinstance(v, str) and v.strip() == ""):
            return "sqlite:///./veritas_ai.db"
        if isinstance(v, str):
            if v.startswith("postgres://"):
                return v.replace("postgres://", "postgresql+psycopg2://", 1)
            elif v.startswith("postgresql://") and not v.startswith("postgresql+"):
                return v.replace("postgresql://", "postgresql+psycopg2://", 1)
        return v

    # Redis / Background
    REDIS_URL: str = "redis://localhost:6379/0"

    # LLM Providers & Safety Controls
    GEMINI_API_KEY: Optional[str] = None
    OPENAI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    DEFAULT_PROVIDER: str = "simulated"
    LLM_REQUEST_TIMEOUT_SECONDS: float = 30.0
    PROJECT_DAILY_LLM_CALL_LIMIT: int = 500
    PROJECT_DAILY_COST_LIMIT_USD: float = 25.0

    # CORS & Trusted Hosts
    CORS_ORIGINS: Annotated[List[str], NoDecode] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ]
    TRUSTED_HOSTS: Annotated[List[str], NoDecode] = ["localhost", "127.0.0.1", "testserver"]

    @field_validator("CORS_ORIGINS", "TRUSTED_HOSTS", mode="before")
    @classmethod
    def parse_csv_list(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            stripped = v.strip()
            if stripped.startswith("["):
                import json

                parsed = json.loads(stripped)
                if isinstance(parsed, list):
                    return [str(x).strip() for x in parsed if str(x).strip()]
            return [x.strip() for x in stripped.split(",") if x.strip()]
        return v

    # Limits & Privacy
    MAX_REQUEST_BODY_BYTES: int = 5 * 1024 * 1024  # 5 MB
    RATE_LIMIT_ENABLED: bool = True
    REDACT_SENSITIVE_DATA: bool = True

    # Pricing Config Path
    PRICING_CONFIG_PATH: str = "config/model_pricing.yaml"

    @model_validator(mode="after")
    def validate_security_invariants(self) -> "Settings":
        if self.ALGORITHM != "HS256":
            raise ValueError("Unsupported JWT signing algorithm; only HS256 is allowed.")

        if self.ENVIRONMENT.lower() != "development":
            if "SECRET_KEY" not in self.model_fields_set:
                raise ValueError(
                    "SECURITY CONFIG ERROR: SECRET_KEY must be explicitly provided outside development."
                )
            if not self.SECRET_KEY or self.SECRET_KEY in _WEAK_SECRET_SENTINELS or len(self.SECRET_KEY) < 32:
                raise ValueError(
                    "SECURITY CONFIG ERROR: Strong SECRET_KEY (>=32 chars, non-default) is required outside development."
                )
            if (
                not self.API_KEY_PEPPER
                or self.API_KEY_PEPPER == "veritas-local-dev-pepper-not-for-production"
                or len(self.API_KEY_PEPPER) < 32
            ):
                raise ValueError(
                    "SECURITY CONFIG ERROR: Strong API_KEY_PEPPER (>=32 chars) is required outside development."
                )
            if "*" in self.CORS_ORIGINS:
                raise ValueError(
                    "SECURITY CONFIG ERROR: Wildcard '*' is forbidden in CORS_ORIGINS with credentials enabled."
                )
            if self.DATABASE_URL.startswith("sqlite"):
                raise ValueError(
                    "SECURITY CONFIG ERROR: SQLite is forbidden outside development; configure PostgreSQL DATABASE_URL."
                )

            from urllib.parse import unquote, urlparse
            from backend.app.core.db_roles import FORBIDDEN_RUNTIME_DB_ROLES

            parsed_db = urlparse(self.DATABASE_URL)
            db_user = unquote(parsed_db.username or "").strip().lower()
            if db_user and db_user in FORBIDDEN_RUNTIME_DB_ROLES:
                raise ValueError(
                    f"SECURITY CONFIG ERROR: Privileged or migration role '{db_user}' is forbidden "
                    "for runtime DATABASE_URL outside development."
                )
        return self


settings = Settings()
