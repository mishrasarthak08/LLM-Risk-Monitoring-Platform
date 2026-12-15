import queue
import threading
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from monitoring.db.models import RunTrace
from monitoring.utils.json_logger import setup_json_logger

logger = setup_json_logger(__name__)

# Bounded queue to avoid memory leaks
trace_queue: queue.Queue = queue.Queue(maxsize=1000)

_engine = None
_SessionLocal = None
_queue_lock = threading.Lock()
_MAX_RETRIES = 3


def get_session():
    global _engine, _SessionLocal
    if _engine is None:
        db_url = os.getenv("DATABASE_URL")
        if not db_url:
            raise RuntimeError("DATABASE_URL must be configured for monitoring.tracing.async_writer.")
        connect_args = {"connect_timeout": 5} if db_url.startswith("postgres") else {}
        _engine = create_engine(db_url, pool_pre_ping=True, connect_args=connect_args)
        _SessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=_engine
        )
    return _SessionLocal()


def worker():
    while True:
        trace_data = None
        try:
            trace_data = trace_queue.get()
            if trace_data is None:  # Sentinel to stop worker
                break

            row_payload = {k: v for k, v in trace_data.items() if k != "_retry_count"}
            with get_session() as session:
                trace_record = RunTrace(**row_payload)
                session.add(trace_record)
                session.commit()
        except Exception as e:
            logger.error(f"Failed to write trace to DB: {e}")
            if isinstance(trace_data, dict):
                retries = int(trace_data.get("_retry_count", 0))
                if retries < _MAX_RETRIES:
                    trace_data["_retry_count"] = retries + 1
                    import time
                    time.sleep(1)
                    try:
                        trace_queue.put_nowait(trace_data)
                    except queue.Full:
                        pass
        finally:
            if trace_data is not None:
                trace_queue.task_done()


# Start the background worker thread (daemon so it doesn't block exit)
writer_thread = threading.Thread(target=worker, daemon=True, name="writer_thread")
writer_thread.start()


def enqueue_trace(trace_data: dict):
    """
    Non-blocking enqueue with a synchronized drop-oldest policy on overflow.
    """
    with _queue_lock:
        try:
            trace_queue.put_nowait(trace_data)
        except queue.Full:
            try:
                trace_queue.get_nowait()
                trace_queue.task_done()
            except queue.Empty:
                pass
            try:
                trace_queue.put_nowait(trace_data)
                logger.warning("Trace queue full: dropped oldest trace.")
            except queue.Full:
                logger.warning("Trace queue remained full after drop-oldest attempt.")
