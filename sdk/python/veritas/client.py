"""
VERITAS AI — Main Python Client & Background Ingestion Worker
"""
import atexit
import functools
import logging
import queue
import random
import threading
import time
from typing import Any, Callable, Dict, Optional
import json
import urllib.parse
import urllib.request
import urllib.error

from .tracer import TraceContext
from .redactor import redact_payload, redact_string
from .exceptions import VeritasConfigurationError

logger = logging.getLogger("veritas")
_LOCAL_HTTP_HOSTS = frozenset({"localhost", "127.0.0.1", "::1", "testserver"})


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Prevents forwarding X-API-Key headers to unintended 3xx redirect targets."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(
            req.full_url,
            code,
            "HTTP redirects are blocked when transmitting VERITAS credentials.",
            headers,
            fp,
        )


def _validate_base_url(raw_url: str) -> str:
    cleaned = (raw_url or "").strip().rstrip("/")
    parsed = urllib.parse.urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise VeritasConfigurationError("base_url must be a valid http(s) URL.")
    host = (parsed.hostname or "").lower()
    if parsed.scheme == "http" and host not in _LOCAL_HTTP_HOSTS:
        raise VeritasConfigurationError(
            "HTTPS is required for non-local VERITAS API endpoints to protect X-API-Key credentials."
        )
    return cleaned


class Veritas:
    def __init__(
        self,
        api_key: str,
        base_url: str = "http://localhost:8000/api/v1",
        timeout: float = 5.0,
        max_retries: int = 3,
        sync_mode: bool = False,
    ):
        if not api_key or not api_key.strip():
            raise VeritasConfigurationError("VERITAS API key is required (e.g. vai_live_...).")

        self.api_key = api_key.strip()
        self.base_url = _validate_base_url(base_url)
        self.timeout = timeout
        self.max_retries = max(1, max_retries)
        self.sync_mode = sync_mode

        self._opener = urllib.request.build_opener(_NoRedirectHandler())
        self._queue: queue.Queue = queue.Queue(maxsize=10000)
        self._stop_event = threading.Event()
        self._worker_thread: Optional[threading.Thread] = None

        if not self.sync_mode:
            self._start_worker()
            atexit.register(self.close)

    def _start_worker(self):
        self._worker_thread = threading.Thread(target=self._worker_loop, daemon=True, name="VeritasWorker")
        self._worker_thread.start()

    def _worker_loop(self):
        while not self._stop_event.is_set() or not self._queue.empty():
            try:
                payload = self._queue.get(timeout=0.25)
            except queue.Empty:
                continue

            try:
                self._deliver_with_retry(payload)
            finally:
                self._queue.task_done()

    def _deliver_with_retry(self, payload: Dict[str, Any]) -> bool:
        endpoint = f"{self.base_url}/traces/ingest"
        sanitized = redact_payload(payload)
        data_bytes = json.dumps(sanitized).encode("utf-8")

        for attempt in range(1, self.max_retries + 1):
            req = urllib.request.Request(
                endpoint,
                data=data_bytes,
                headers={
                    "Content-Type": "application/json",
                    "X-API-Key": self.api_key,
                    "User-Agent": "veritas-python-sdk/2.0.0",
                },
                method="POST",
            )

            try:
                with self._opener.open(req, timeout=self.timeout) as resp:
                    if resp.status in (200, 201):
                        return True
            except urllib.error.HTTPError as e:
                body_preview = redact_string(e.read().decode("utf-8", "ignore")[:300]) if e.fp else str(e.reason)
                if 300 <= e.code < 500:
                    logger.error("VERITAS ingestion rejected [HTTP %d]: %s", e.code, body_preview)
                    return False
                logger.warning("VERITAS ingestion attempt %d/%d server error [HTTP %d]", attempt, self.max_retries, e.code)
            except Exception as e:
                logger.warning("VERITAS ingestion attempt %d/%d failed: %s", attempt, self.max_retries, redact_string(str(e)))

            if attempt < self.max_retries:
                sleep_time = (0.5 * (2 ** (attempt - 1))) + random.uniform(0.05, 0.2)
                time.sleep(sleep_time)

        logger.error("Failed to deliver trace to VERITAS after %d attempts.", self.max_retries)
        return False

    def enqueue_trace(self, payload: Dict[str, Any]):
        if self.sync_mode:
            self._deliver_with_retry(payload)
        else:
            try:
                self._queue.put_nowait(payload)
            except queue.Full:
                logger.warning("VERITAS trace buffer full (10,000 items). Dropping telemetry to protect application memory.")

    def trace(self, name: str, model_name: Optional[str] = None) -> TraceContext:
        """Context manager to instrument an LLM transaction."""
        return TraceContext(client=self, feature_name=name, model_name=model_name)

    def traced(self, feature_name: Optional[str] = None, model_name: Optional[str] = None):
        """Decorator to instrument a function call."""
        def decorator(func: Callable):
            fname = feature_name or func.__name__

            @functools.wraps(func)
            def wrapper(*args, **kwargs):
                with self.trace(name=fname, model_name=model_name) as t:
                    t.log_input({"args": args, "kwargs": kwargs})
                    result = func(*args, **kwargs)
                    t.log_output(result)
                    return result
            return wrapper
        return decorator

    def flush(self, timeout: float = 5.0):
        """Block until all buffered traces have completed HTTP delivery (up to timeout)."""
        if self.sync_mode or not self._queue:
            return
        joiner = threading.Thread(target=self._queue.join, daemon=True)
        joiner.start()
        joiner.join(timeout=timeout)

    def close(self):
        """Gracefully flush and terminate background ingestion thread."""
        self.flush(timeout=3.0)
        self._stop_event.set()
        if self._worker_thread and self._worker_thread.is_alive():
            self._worker_thread.join(timeout=1.0)

