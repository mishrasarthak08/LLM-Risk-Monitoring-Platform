"""
VERITAS AI — Background Distributed Worker & Continuous Drift Monitor
Powered by Celery and Redis.
"""
import uuid
import datetime
import threading
from typing import Optional, List, Dict, Any
from celery import Celery
from celery.exceptions import SoftTimeLimitExceeded
from celery.schedules import crontab
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import SessionLocal
from backend.app.core.rls import list_active_project_org_pairs, set_rls_organization_context
from backend.app.models.tenant import Project
from backend.app.models.trace import Trace
from backend.app.models.drift import DriftReferenceDistribution, DriftEvent
from backend.app.statistics.drift_detectors import (
    population_stability_index,
    kolmogorov_smirnov_shift,
    two_proportion_z_shift
)
from backend.app.services.audit_service import record_audit_event

# Initialize Celery app
celery_app = Celery(
    "veritas_worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_soft_time_limit=270,
    task_time_limit=300,
    worker_prefetch_multiplier=1,
    broker_connection_retry_on_startup=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
)

_WORKER_LOCK_TTL_SECONDS = 90
_WORKER_LOCK_RENEW_INTERVAL_SECONDS = 30
_RENEW_LOCK_LUA = (
    "if redis.call('get', KEYS[1]) == ARGV[1] then "
    "return redis.call('pexpire', KEYS[1], ARGV[2]) "
    "else return 0 end"
)
_RELEASE_LOCK_LUA = (
    "if redis.call('get', KEYS[1]) == ARGV[1] then "
    "return redis.call('del', KEYS[1]) "
    "else return 0 end"
)


def _get_worker_redis():
    import redis as redis_lib

    return redis_lib.Redis.from_url(
        settings.REDIS_URL,
        socket_connect_timeout=2.0,
        socket_timeout=2.0,
        decode_responses=True,
    )


def _renew_distributed_lock(client, lock_key: str, token: str, ttl_seconds: int) -> bool:
    try:
        res = client.eval(_RENEW_LOCK_LUA, 1, lock_key, token, str(int(ttl_seconds * 1000)))
        return bool(res)
    except Exception:
        return False


def _start_lock_heartbeat(
    client,
    lock_key: str,
    token: str,
    ttl_seconds: int = _WORKER_LOCK_TTL_SECONDS,
    interval_seconds: float = _WORKER_LOCK_RENEW_INTERVAL_SECONDS,
) -> tuple[threading.Event, threading.Thread]:
    stop_event = threading.Event()

    def _heartbeat_loop() -> None:
        while not stop_event.wait(interval_seconds):
            if not _renew_distributed_lock(client, lock_key, token, ttl_seconds):
                break

    thread = threading.Thread(target=_heartbeat_loop, name="veritas-worker-lock-heartbeat", daemon=True)
    thread.start()
    return stop_event, thread


def _release_distributed_lock(client, lock_key: str, token: str) -> None:
    try:
        client.eval(_RELEASE_LOCK_LUA, 1, lock_key, token)
    except Exception:
        pass


try:
    from celery import signals as celery_signals

    @celery_signals.worker_process_init.connect
    def _enforce_worker_db_role_on_init(**_kwargs) -> None:
        from backend.app.core.database import engine, verify_runtime_db_role

        if settings.ENVIRONMENT.lower() != "development" and engine.dialect.name == "postgresql":
            verify_runtime_db_role(engine)
except Exception:
    pass

# Optional Periodic Beat Schedule
celery_app.conf.beat_schedule = {
    "continuous-hourly-drift-monitor": {
        "task": "backend.app.worker.run_scheduled_drift_analysis",
        "schedule": crontab(minute=0),  # Top of every hour
        "args": ()
    }
}


@celery_app.task(name="backend.app.worker.run_scheduled_drift_analysis")
def run_scheduled_drift_analysis(project_id_str: Optional[str] = None) -> Dict[str, Any]:
    import uuid as uuid_lib
    from backend.app.core.database import verify_runtime_db_role

    if settings.ENVIRONMENT.lower() != "development":
        bound_engine = SessionLocal.kw.get("bind") if hasattr(SessionLocal, "kw") and isinstance(SessionLocal.kw, dict) else None
        verify_runtime_db_role(bound_engine)

    lock_key = f"veritas:lock:scheduled_drift:{project_id_str or 'all'}"
    lock_token = str(uuid_lib.uuid4())
    redis_client = None
    lock_acquired = False
    heartbeat_stop: Optional[threading.Event] = None
    heartbeat_thread: Optional[threading.Thread] = None

    try:
        redis_client = _get_worker_redis()
        lock_acquired = bool(
            redis_client.set(lock_key, lock_token, nx=True, ex=_WORKER_LOCK_TTL_SECONDS)
        )
    except Exception:
        redis_client = None
        if settings.ENVIRONMENT.lower() != "development":
            return {"status": "error", "detail": "redis_coordination_unavailable"}
        lock_acquired = True  # Local dev without Redis degrades gracefully for single-worker runs

    if not lock_acquired:
        return {"status": "skipped_duplicate", "lock_key": lock_key}

    if redis_client is not None:
        heartbeat_stop, heartbeat_thread = _start_lock_heartbeat(
            redis_client,
            lock_key,
            lock_token,
            ttl_seconds=_WORKER_LOCK_TTL_SECONDS,
            interval_seconds=_WORKER_LOCK_RENEW_INTERVAL_SECONDS,
        )

    try:
        return _run_scheduled_drift_analysis_impl(project_id_str)
    except SoftTimeLimitExceeded:
        return {"status": "aborted_time_limit", "lock_key": lock_key}
    finally:
        if heartbeat_stop is not None:
            heartbeat_stop.set()
        if heartbeat_thread is not None:
            heartbeat_thread.join(timeout=2.0)
        if redis_client is not None:
            _release_distributed_lock(redis_client, lock_key, lock_token)


def _run_scheduled_drift_analysis_impl(project_id_str: Optional[str] = None) -> Dict[str, Any]:
    """
    Evaluates rolling production traffic over the past 24 hours against baseline distributions.
    Computes PSI, Kolmogorov-Smirnov, and Two-Proportion Z tests.
    Logs DriftEvent if PSI >= 0.25 (CRITICAL), PSI >= 0.10 (WARNING), or KS p < 0.05.
    """
    db: Session = SessionLocal()
    now = datetime.datetime.now(datetime.timezone.utc)
    cutoff = now - datetime.timedelta(hours=24)
    total_events_created = 0
    projects_analyzed = 0

    try:
        target_project_id = uuid.UUID(project_id_str) if project_id_str else None
        project_pairs = list_active_project_org_pairs(db, project_id=target_project_id)

        for project_id, org_id in project_pairs:
            set_rls_organization_context(db, [org_id])
            project = db.query(Project).filter(Project.id == project_id, Project.is_active == True).first()
            if not project:
                continue
            projects_analyzed += 1
            project_events_created = 0
            # Retrieve reference distributions for project
            ref_dists = db.query(DriftReferenceDistribution).filter(
                DriftReferenceDistribution.project_id == project.id,
                DriftReferenceDistribution.is_active == True
            ).all()

            for ref in ref_dists:
                traces = db.query(Trace).filter(
                    Trace.project_id == project.id,
                    Trace.feature_name == ref.feature_name,
                    Trace.created_at >= cutoff
                ).all()

                if not traces or len(traces) < 20:
                    continue

                if ref.metric_name == "output_length":
                    cur_vals = [len(t.output_text or "") for t in traces if t.output_text]
                    ref_vals = ref.distribution_summary.get("values", [])
                    if len(cur_vals) >= 20 and len(ref_vals) >= 20:
                        # 1. PSI Test
                        psi_res = population_stability_index(ref_vals, cur_vals, bins=10, min_sample_size=20)
                        # 2. KS Shift Test
                        ks_res = kolmogorov_smirnov_shift(ref_vals, cur_vals, p_value_threshold=0.05, min_sample_size=20)

                        if psi_res["psi"] >= 0.10 or ks_res["is_drift"]:
                            severity = "CRITICAL" if psi_res["psi"] >= 0.25 else "WARNING"
                            evt = DriftEvent(
                                id=uuid.uuid4(),
                                project_id=project.id,
                                feature_name=ref.feature_name,
                                metric_name="output_length",
                                window_start=cutoff,
                                window_end=now,
                                sample_size=len(cur_vals),
                                test_type="PSI_AND_KS",
                                statistic_value=psi_res["psi"],
                                threshold=0.25,
                                p_value=ks_res.get("p_value", 0.0),
                                severity=severity,
                                triage_status="OPEN",
                                resolution_notes=f"Scheduled drift scan detected shift: PSI={psi_res['psi']:.4f}, KS-stat={ks_res['ks_statistic']:.4f}"
                            )
                            db.add(evt)
                            project_events_created += 1
                            total_events_created += 1

                elif ref.metric_name == "refusal_rate":
                    cur_refusals = sum(1 for t in traces if t.status in ("REFUSAL", "ERROR"))
                    cur_total = len(traces)
                    ref_refusals = ref.distribution_summary.get("refusals", 2)
                    ref_total = ref.distribution_summary.get("total", 100)

                    z_res = two_proportion_z_shift(ref_refusals, ref_total, cur_refusals, cur_total, p_value_threshold=0.05)
                    if z_res["is_drift"]:
                        evt = DriftEvent(
                            id=uuid.uuid4(),
                            project_id=project.id,
                            feature_name=ref.feature_name,
                            metric_name="refusal_rate",
                            window_start=cutoff,
                            window_end=now,
                            sample_size=cur_total,
                            test_type="TWO_PROP_Z",
                            statistic_value=z_res["z_statistic"],
                            threshold=0.05,
                            p_value=z_res["p_value"],
                            severity=z_res["severity"],
                            triage_status="OPEN",
                            resolution_notes=f"Refusal rate shifted from {ref_refusals/ref_total:.1%} to {cur_refusals/cur_total:.1%}"
                        )
                        db.add(evt)
                        project_events_created += 1
                        total_events_created += 1

            # Log audit event for scan (per project, under active transaction-local RLS context)
            record_audit_event(
                db=db,
                project_id=project.id,
                actor_email="system.celery@veritas.internal",
                event_type="SCHEDULED_DRIFT_ANALYSIS_COMPLETED",
                payload={
                    "window_start": cutoff.isoformat(),
                    "window_end": now.isoformat(),
                    "events_flagged": project_events_created
                },
                commit=False,
            )
            db.commit()
            from backend.app.core.rls import clear_rls_organization_context
            clear_rls_organization_context(db)

        return {
            "status": "success",
            "projects_analyzed": projects_analyzed,
            "drift_events_created": total_events_created,
            "timestamp": now.isoformat()
        }
    except Exception as e:
        db.rollback()
        raise e
    finally:
        from backend.app.core.rls import clear_rls_organization_context
        clear_rls_organization_context(db)
        db.close()


if __name__ == "__main__":
    summary = run_scheduled_drift_analysis()
    print(summary)

