"""
VERITAS AI — Main FastAPI Application
Enterprise LLM Reliability, Evaluation, Observability, and Governance Platform.
"""
from contextlib import asynccontextmanager
import time
import uuid

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.datastructures import MutableHeaders
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend.app.core.config import settings
from backend.app.core.database import engine, SessionLocal
from backend.app.core.rate_limit import is_redis_available
from backend.app.core.redactor import redact_string
from backend.app.models import Base
from backend.app.api.v1 import (
    auth,
    projects,
    traces,
    prompts,
    datasets,
    regressions,
    drift,
    calibration,
    audit,
    reports
)


class _PayloadTooLargeError(Exception):
    pass


class BodySizeLimitMiddleware:
    """ASGI middleware enforcing settings.MAX_REQUEST_BODY_BYTES before buffering."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        max_bytes = settings.MAX_REQUEST_BODY_BYTES
        for name, value in scope.get("headers", []):
            if name.lower() == b"content-length":
                try:
                    content_length = int(value.decode("latin-1").strip())
                except ValueError:
                    resp = JSONResponse({"detail": "Invalid Content-Length header."}, status_code=400)
                    await resp(scope, receive, send)
                    return
                if content_length < 0:
                    resp = JSONResponse({"detail": "Invalid Content-Length header."}, status_code=400)
                    await resp(scope, receive, send)
                    return
                if content_length > max_bytes:
                    resp = JSONResponse({"detail": "Request payload too large."}, status_code=413)
                    await resp(scope, receive, send)
                    return
                break

        received = 0
        response_started = False

        async def bounded_receive():
            nonlocal received
            message = await receive()
            if message.get("type") == "http.request":
                received += len(message.get("body", b""))
                if received > max_bytes:
                    raise _PayloadTooLargeError()
            return message

        async def send_tracker(message):
            nonlocal response_started
            if message.get("type") == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.app(scope, bounded_receive, send_tracker)
        except _PayloadTooLargeError:
            if not response_started:
                resp = JSONResponse({"detail": "Request payload too large."}, status_code=413)
                await resp(scope, receive, send)


class SecurityHeadersMiddleware:
    """ASGI middleware injecting correlation IDs and hardened HTTP security headers."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start_time = time.perf_counter()
        request_id = None
        for name, value in scope.get("headers", []):
            if name.lower() == b"x-request-id":
                candidate = value.decode("latin-1", errors="ignore").strip()
                if candidate and len(candidate) <= 64 and all(c.isalnum() or c in "-_." for c in candidate):
                    request_id = candidate
                break
        if not request_id:
            request_id = str(uuid.uuid4())

        path = scope.get("path", "")
        is_dev = settings.ENVIRONMENT.lower() == "development"

        async def send_wrapper(message):
            if message.get("type") == "http.response.start":
                headers = MutableHeaders(scope=message)
                elapsed = time.perf_counter() - start_time
                headers["X-Process-Time-Sec"] = f"{elapsed:.4f}"
                headers["X-Platform"] = "VERITAS-AI"
                headers["X-Request-ID"] = request_id
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
                if path.startswith(settings.API_V1_PREFIX):
                    headers["Cache-Control"] = "no-store"
                if not is_dev:
                    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
            await send(message)

        await self.app(scope, receive, send_wrapper)


@asynccontextmanager
async def lifespan(app: FastAPI):
    from backend.app.core.database import verify_runtime_db_role, wait_for_database_ready

    # Never execute silent DDL against PostgreSQL during application startup;
    # PostgreSQL schema lifecycle belongs exclusively to Alembic under veritas_migrator.
    if settings.ENVIRONMENT.lower() == "development" and engine.dialect.name == "sqlite":
        try:
            Base.metadata.create_all(bind=engine)
        except Exception as e:
            print(f"[VERITAS AI] SQLite dev schema notice: {redact_string(str(e))}")
    elif engine.dialect.name == "postgresql":
        if settings.ENVIRONMENT.lower() != "development":
            wait_for_database_ready(engine)
            verify_runtime_db_role(engine)
        else:
            try:
                wait_for_database_ready(engine, max_attempts=1, retry_delay_seconds=0.0)
            except Exception as e:
                print(f"[VERITAS AI] PostgreSQL startup notice: {redact_string(str(e))}")
    try:
        yield
    finally:
        engine.dispose()


_is_dev = settings.ENVIRONMENT.lower() == "development"

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Enterprise LLM Reliability, Evaluation, Observability, and Governance Platform (SR 11-7 / OCC 2011-12 compliant)",
    docs_url="/docs" if _is_dev else None,
    redoc_url="/redoc" if _is_dev else None,
    openapi_url="/openapi.json" if _is_dev else None,
    lifespan=lifespan,
)

# Middleware stack (last added = outermost wrapper)
app.add_middleware(BodySizeLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-API-Key",
        "X-Project-Slug",
        "X-CSRF-Token",
        "X-Request-ID",
    ],
)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.TRUSTED_HOSTS)


@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok"}


@app.get("/readyz", tags=["System"])
def readiness_check():
    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        bind = db.get_bind()
        if bind is not None and bind.dialect.name == "postgresql":
            db.execute(text("SELECT 1 FROM public.projects WHERE false"))
    except Exception:
        return JSONResponse(status_code=503, content={"status": "unavailable", "detail": "database_unavailable"})
    finally:
        db.close()

    if settings.ENVIRONMENT.lower() != "development" and settings.RATE_LIMIT_ENABLED:
        if not is_redis_available():
            return JSONResponse(status_code=503, content={"status": "unavailable", "detail": "redis_unavailable"})

    return {"status": "ready"}


# Mount API V1 Routers
app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(projects.router, prefix=settings.API_V1_PREFIX)
app.include_router(traces.router, prefix=settings.API_V1_PREFIX)
app.include_router(prompts.router, prefix=settings.API_V1_PREFIX)
app.include_router(datasets.router, prefix=settings.API_V1_PREFIX)
app.include_router(regressions.router, prefix=settings.API_V1_PREFIX)
app.include_router(drift.router, prefix=settings.API_V1_PREFIX)
app.include_router(calibration.router, prefix=settings.API_V1_PREFIX)
app.include_router(audit.router, prefix=settings.API_V1_PREFIX)
app.include_router(reports.router, prefix=settings.API_V1_PREFIX)

