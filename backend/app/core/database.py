"""
VERITAS AI — Database Engine, Session Factory, and Dependency Injection
Configures connection timeouts, statement timeouts, and pooled Postgres sessions.
"""
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from backend.app.core.config import settings
from backend.app.models.base import Base

db_url = settings.DATABASE_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+psycopg2://", 1)
elif db_url.startswith("postgresql://") and "+psycopg2" not in db_url:
    db_url = db_url.replace("postgresql://", "postgresql+psycopg2://", 1)

connect_args: dict = {}
engine_kwargs: dict = {
    "pool_pre_ping": True,
    "echo": settings.SQL_ECHO,
}
if db_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
elif db_url.startswith("postgresql"):
    connect_args = {
        "connect_timeout": settings.DATABASE_CONNECT_TIMEOUT,
        "options": f"-c statement_timeout={settings.DATABASE_STATEMENT_TIMEOUT_MS}",
    }
    engine_kwargs.update({
        "pool_size": settings.DATABASE_POOL_SIZE,
        "max_overflow": settings.DATABASE_MAX_OVERFLOW,
        "pool_timeout": settings.DATABASE_POOL_TIMEOUT,
        "pool_recycle": settings.DATABASE_POOL_RECYCLE,
    })

engine = create_engine(
    db_url,
    connect_args=connect_args,
    **engine_kwargs,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def verify_runtime_db_role(target_engine=None) -> dict:
    """Fail closed outside development if the runtime DB connection holds superuser or BYPASSRLS."""
    from backend.app.core.db_roles import FORBIDDEN_RUNTIME_DB_ROLES, fetch_current_role_flags

    active_engine = target_engine or engine
    with active_engine.connect() as conn:
        flags = fetch_current_role_flags(conn)

    if (
        settings.ENVIRONMENT.lower() != "development"
        and flags.get("dialect") == "postgresql"
    ):
        if flags.get("rolsuper") or flags.get("rolbypassrls"):
            raise RuntimeError(
                f"SECURITY STARTUP ERROR: Database role '{flags.get('rolname')}' has "
                "rolsuper or rolbypassrls enabled, defeating PostgreSQL RLS."
            )
        if flags.get("rolname", "").lower() in FORBIDDEN_RUNTIME_DB_ROLES:
            raise RuntimeError(
                f"SECURITY STARTUP ERROR: Database role '{flags.get('rolname')}' is forbidden for runtime connections."
            )
    return flags


def wait_for_database_ready(
    target_engine=None,
    max_attempts: int = 3,
    retry_delay_seconds: float = 1.0,
) -> None:
    """Wait boundedly for transient DB startup errors while failing immediately on permanent errors."""
    import time
    from sqlalchemy import text
    from sqlalchemy.exc import OperationalError

    active_engine = target_engine or engine
    attempts = max(1, max_attempts)
    last_exc: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            with active_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except OperationalError as exc:
            last_exc = exc
            if attempt >= attempts:
                raise
            time.sleep(retry_delay_seconds)
    if last_exc is not None:
        raise last_exc


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that provides a transactional database session."""
    from backend.app.core.rls import clear_rls_organization_context

    db = SessionLocal()
    try:
        yield db
    finally:
        clear_rls_organization_context(db)
        db.close()

