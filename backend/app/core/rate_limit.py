"""
VERITAS AI — Sliding-Window Rate Limiting Layer
Uses Redis when available with thread-safe in-memory sliding-window fallback.
"""
import time
import threading
from collections import defaultdict, deque
from typing import Callable, Optional
from fastapi import HTTPException, Request, status

from backend.app.core.config import settings

try:
    import redis as _redis_pkg
except ImportError:  # pragma: no cover
    _redis_pkg = None

_mem_lock = threading.Lock()
_mem_buckets: dict[str, deque[float]] = defaultdict(deque)
_redis_client = None
_last_redis_retry_ts: float = 0.0
_REDIS_RETRY_COOLDOWN_SECONDS = 5.0


def _get_redis_client():
    global _redis_client, _last_redis_retry_ts
    if _redis_client is not None:
        return _redis_client
    now = time.monotonic()
    if _last_redis_retry_ts and (now - _last_redis_retry_ts) < _REDIS_RETRY_COOLDOWN_SECONDS:
        return None
    _last_redis_retry_ts = now
    if _redis_pkg is None or not settings.REDIS_URL:
        return None
    try:
        client = _redis_pkg.Redis.from_url(
            settings.REDIS_URL,
            socket_connect_timeout=0.5,
            socket_timeout=0.5,
            decode_responses=True,
        )
        client.ping()
        _redis_client = client
    except Exception:
        _redis_client = None
    return _redis_client


def is_redis_available() -> bool:
    """Live health ping used by readiness checks outside development."""
    global _redis_client
    client = _get_redis_client()
    if client is None:
        return False
    try:
        return bool(client.ping())
    except Exception:
        _redis_client = None
        return False


def reset_rate_limits() -> None:
    """Clears in-memory and Redis rate-limit state (for deterministic test isolation)."""
    with _mem_lock:
        _mem_buckets.clear()
    client = _get_redis_client()
    if client is not None:
        try:
            keys = list(client.scan_iter("rl:*", count=500))
            if keys:
                client.delete(*keys)
        except Exception:
            pass


def _client_identifier(request: Request) -> str:
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def check_rate_limit(key: str, max_requests: int, window_seconds: int) -> None:
    if not settings.RATE_LIMIT_ENABLED:
        return

    is_dev = settings.ENVIRONMENT.lower() == "development"
    client = _get_redis_client()
    if client is not None:
        try:
            pipe = client.pipeline()
            pipe.incr(key)
            pipe.ttl(key)
            count, ttl = pipe.execute()
            if count == 1 or ttl == -1:
                client.expire(key, window_seconds)
            if count > max_requests:
                retry_after = max(1, int(ttl if ttl and ttl > 0 else window_seconds))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Rate limit exceeded. Please retry later.",
                    headers={"Retry-After": str(retry_after)},
                )
            return
        except HTTPException:
            raise
        except Exception:
            if not is_dev:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Rate limiting service unavailable.",
                )
    elif not is_dev:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Rate limiting service unavailable.",
        )

    now = time.monotonic()
    cutoff = now - window_seconds
    with _mem_lock:
        bucket = _mem_buckets[key]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            retry_after = max(1, int(window_seconds - (now - bucket[0])))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please retry later.",
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)


def rate_limit_dependency(
    bucket: str,
    max_requests: int,
    window_seconds: int = 60,
    key_fn: Optional[Callable[[Request], str]] = None,
):
    """FastAPI dependency enforcing per-client sliding-window request limits."""

    def _limiter(request: Request) -> None:
        ident = key_fn(request) if key_fn else _client_identifier(request)
        check_rate_limit(f"rl:{bucket}:{ident}", max_requests=max_requests, window_seconds=window_seconds)

    return _limiter
