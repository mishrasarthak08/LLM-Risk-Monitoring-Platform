# VERITAS AI — Stage 2.1 Infrastructure Hardening & Database Privilege Separation

**Date:** December 14, 2026  
**Branch:** `security/p0-hardening` (uncommitted working tree preserved; no commits/pushes executed)  
**PostgreSQL Baseline:** PostgreSQL 14.19 (`veritas_ai_dev`), Alembic Head `0005_privilege_separation`  
**Docker Daemon Status:** `DOCKER_RUNNING=no` (static validation and Compose schema expansion completed; container runtime execution blocked by unavailable daemon)

---

## 1. Original Infrastructure Weaknesses

1. **Superuser Compose Database Identity:** `docker-compose.yml` initialized PostgreSQL with `veritas_dev` (`SUPERUSER`) and passed the same superuser credentials to both `backend` and `worker`, completely bypassing PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY` does not restrict `SUPERUSER`).
2. **Permissive `public` Schema & `SECURITY DEFINER` Exposure:** Default PostgreSQL `PUBLIC` retained `CREATE` on `public` and `EXECUTE` on `resolve_api_key_org_id(text)` and `list_active_project_orgs()`. Both functions also lacked `SET search_path = pg_catalog`.
3. **Runtime Access to Privileged Objects:** Application credentials held excessive DDL privileges, access to `alembic_version`, and `UPDATE`/`DELETE` capabilities on the hash-chained `audit_events` ledger, while `worker` held broader table privileges than needed.
4. **Silent Application DDL & Missing Role Guards:** `backend/app/main.py` invoked `Base.metadata.create_all(bind=engine)` in `development` even against PostgreSQL, and `config.py` / `database.py` lacked explicit fail-closed checks blocking superuser/migrator credentials outside development.
5. **Post-`COMMIT` RLS Context Loss Under `NOBYPASSRLS`:** Live full-stack E2E testing against `veritas_app` exposed a real ORM/RLS defect: PostgreSQL `COMMIT` cleared transaction-local `app.current_organization_ids`, causing subsequent mid-request `db.refresh()` and lazy ORM loads (`projects.py`, `datasets.py`, `regression_service.py`) to fail with `InvalidRequestError` or `ObjectDeletedError`.
6. **Startup Ordering, Signal Handling & Worker Coordination:** `docker-compose.yml` lacked a dedicated migration container, lacked production port stripping for DB/Redis, omitted `exec` PID-1 forwarding for `uvicorn`/`celery`, and omitted a distributed duplicate-execution guard on `run_scheduled_drift_analysis`.
7. **Pydantic Settings CSV Env Crash:** `CORS_ORIGINS` and `TRUSTED_HOSTS` crashed `pydantic-settings` `EnvSettingsSource` (`JSONDecodeError`) whenever comma-separated strings were injected via environment variables (`.env.example`, Compose, CI).

---

## 2. Final Database Role Architecture

```
                         ┌───────────────────────────┐
                         │   Bootstrap Admin Role    │
                         │  (POSTGRES_USER / Admin)  │
                         │  Cluster init & role setup│
                         └─────────────┬─────────────┘
                                       │ creates & grants
          ┌────────────────────────────┼────────────────────────────┐
          ▼                            ▼                            ▼
┌───────────────────┐      ┌───────────────────────┐      ┌───────────────────┐
│  veritas_migrator │      │  veritas_rls_definer  │      │    veritas_app    │
│ LOGIN, NOINHERIT  │─────▶│  NOLOGIN, BYPASSRLS   │      │ LOGIN, NOBYPASSRLS│
│ NOSUPERUSER       │member│  NOSUPERUSER          │      │ FastAPI runtime   │
│ Owns tables/seq   │      │  Owns 2 lookup fns    │      │ Append-only audit │
│ Runs Alembic      │      │  search_path=pg_cat.. │      │ Uses resolve_api..│
└───────────────────┘      └───────────┬───────────┘      └───────────────────┘
                                       │ EXECUTE grant only
                                       ▼
                           ┌───────────────────────┐
                           │    veritas_worker     │
                           │  LOGIN, NOBYPASSRLS   │
                           │  Celery drift worker  │
                           │  Uses list_active_... │
                           └───────────────────────┘
```

Implemented centrally in [db_roles.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/db_roles.py), migration [0005_privilege_separation_and_definer_hardening.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/alembic/versions/0005_privilege_separation_and_definer_hardening.py), [provision_postgres_roles.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/scripts/provision_postgres_roles.py), and [init-roles.sh](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/infra/postgres/init-roles.sh).

---

## 3. Privilege Matrix

| Principal | Login | Superuser | `BYPASSRLS` | `public` Schema | Table / Sequence Privileges | Function Privileges |
| --- | --- | --- | --- | --- | --- | --- |
| `PUBLIC` | N/A | N/A | N/A | `USAGE` only (`CREATE` revoked) | None | None (`EXECUTE` revoked on all helpers) |
| `veritas_migrator` | Yes (`NOINHERIT`) | No | No | `USAGE, CREATE` | Owns all tables/sequences & `alembic_version`; sets `DEFAULT PRIVILEGES` | Owns `app_current_org_ids()`; `MEMBER` of `veritas_rls_definer` for function upgrades |
| `veritas_rls_definer` | **No** | No | **Yes** | `USAGE, CREATE` | `SELECT` only on `api_keys`, `projects`, `organizations` | Owns `resolve_api_key_org_id(text)` and `list_active_project_orgs()` |
| `veritas_app` | Yes | No | **No** | `USAGE` only | App DML (`SELECT/INSERT/UPDATE/DELETE`) via `DEFAULT PRIVILEGES`; **no** `alembic_version`; `audit_events` `SELECT, INSERT` only | `EXECUTE` on `app_current_org_ids()`, `resolve_api_key_org_id(text)`; **denied** `list_active_project_orgs()` |
| `veritas_worker` | Yes | No | **No** | `USAGE` only | `SELECT` (`organizations`, `drift_reference_distributions`, `traces`), `SELECT/UPDATE` (`projects` for `FOR UPDATE`), `SELECT/INSERT/UPDATE` (`drift_events`), `SELECT/INSERT` (`audit_events`); **denied** `users`, `api_keys`, `prompts`, `datasets`, `alembic_version` | `EXECUTE` on `app_current_org_ids()`, `list_active_project_orgs()`; **denied** `resolve_api_key_org_id(text)` |

---

## 4. RLS and `SECURITY DEFINER` Security Model

- **Function Hardening:** Both `public.resolve_api_key_org_id(p_hashed_key text)` and `public.list_active_project_orgs()` are owned by non-login `veritas_rls_definer`, define `SECURITY DEFINER SET search_path = pg_catalog`, fully schema-qualify `public.*` tables, execute read-only `SQL` queries, and validate `pg_catalog.length(p_hashed_key) >= 32` for API key lookups.
- **Session Transaction Persistence (`after_begin`):** [rls.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/rls.py) records authorized org IDs in `Session.info` during `set_rls_organization_context` and re-binds `pg_catalog.set_config('app.current_organization_ids', ..., true)` via SQLAlchemy's `after_begin` hook whenever a subsequent transaction starts within the same authenticated HTTP/worker `Session` (resolving post-`COMMIT` `db.refresh` and ORM lazy-load failures cleanly).
- **Pool Isolation:** Every PostgreSQL GUC binding remains strictly transaction-local (`is_local=true`), and [database.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/database.py) (`get_db`) and [worker.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/worker.py) explicitly call `clear_rls_organization_context(db)` after commits/project boundaries and before closing sessions.

---

## 5. Migration Execution Architecture

- **Fresh Clusters (`init-roles.sh`):** Mounted into Postgres `/docker-entrypoint-initdb.d/01-init-roles.sh:ro` in [docker-compose.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/docker-compose.yml). Safely binds role passwords via PostgreSQL session GUCs (`set_config` + `format('%L')`) rather than raw interpolation.
- **Existing Populated Volumes (`provision_postgres_roles.py`):** Idempotently creates missing roles, updates privileges, revokes `PUBLIC` schema/function rights, transfers table/sequence ownership to `veritas_migrator`, and runs `harden_db_functions_and_privileges()` **without dropping or modifying data**. Supports `--verify-only`.
- **Separated Compose Lifecycle (`migrate` service):** Runs `alembic -c backend/alembic.ini upgrade head && alembic -c backend/alembic.ini check` as `veritas_migrator` (`restart: "no"`) before `backend` or `worker` start (`condition: service_completed_successfully`). FastAPI's `lifespan` never executes `Base.metadata.create_all` against PostgreSQL.

---

## 6. Docker & Deployment Service Architecture

- **Container Non-Root & Reproducibility:** [Dockerfile](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/Dockerfile) runs under `USER appuser`, installs hash-pinned dependencies via `--require-hashes -r requirements.lock`, and uses `exec uvicorn` for PID-1 `SIGTERM` delivery. [frontend/Dockerfile](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/frontend/Dockerfile) runs under `USER nextjs`.
- **Dev vs. Prod Separation:**
  - [docker-compose.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/docker-compose.yml) binds dev UI/API ports exclusively to `127.0.0.1`, uses internal bridge network `veritas_internal`, uses `REDISCLI_AUTH` inside Redis healthchecks (no CLI password arg exposure), and runs Celery healthchecks via `celery status`.
  - [docker-compose.prod.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/docker-compose.prod.yml) enforces `ENVIRONMENT=production`, drops host port mappings from `postgres` and `redis` (`ports: !reset []`), enables Redis AOF + `noeviction`, and applies `no-new-privileges:true` and `cap_drop: [ALL]`.
- **Render Note:** [render.yaml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/render.yaml) now uses `/readyz` (`healthCheckPath: /readyz`). Because Render managed free Postgres provisions a single database user without superuser role-creation rights, multi-role `provision_postgres_roles.py` requires self-hosted Postgres/RDS with admin bootstrap access; the `FORCE ROW LEVEL SECURITY` policies remain active on managed non-superuser owners.

---

## 7. Startup, Configuration & Recovery Behavior

- **Settings Validation ([config.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/config.py)):** Added `Annotated[List[str], NoDecode]` + JSON/CSV parsing on `CORS_ORIGINS`/`TRUSTED_HOSTS`, configurable SQLAlchemy pool bounds (`DATABASE_POOL_SIZE=10`, `DATABASE_MAX_OVERFLOW=20`, `DATABASE_POOL_TIMEOUT=15`, `DATABASE_POOL_RECYCLE=1800`), and fail-closed validator rejecting `postgres`/`veritas_admin`/`veritas_dev`/`veritas_migrator`/`veritas_rls_definer` in `DATABASE_URL` outside `development`.
- **Startup & Shutdown ([database.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/database.py), [main.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/main.py)):** Non-dev startup executes bounded `wait_for_database_ready()` (retrying `OperationalError` only up to 3 attempts), immediately invokes `verify_runtime_db_role()` (`RuntimeError` if `rolsuper` or `rolbypassrls`), and disposes connections cleanly via `engine.dispose()` on shutdown.
- **Health vs. Readiness (`/health` vs. `/readyz`):** `/readyz` checks `SELECT 1`, verifies schema presence (`SELECT 1 FROM public.projects WHERE false` on PostgreSQL), and requires live Redis availability outside `development`.
- **Worker Reliability ([worker.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/worker.py)):** Configured `broker_connection_retry_on_startup=True`, `task_acks_late=True`, `task_reject_on_worker_lost=True`, `worker_process_init` DB role enforcement outside `development`, and Redis lock (`veritas:lock:scheduled_drift:{project|all}`, `nx=True, ex=240`) with token-checked Lua release (failing closed outside `development` if Redis is unreachable). [drift_scheduler.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/drift_scheduler.yml) now passes `REDIS_URL`.

---

## 8. Security Tests and Observed Results

All checks below ran directly **after** the final code/test edit against live PostgreSQL 14.19 (`veritas_ai_dev`) and live Redis (`PONG`):

| Check | Command | Exact Result |
| --- | --- | --- |
| Full Backend Suite | `PYTHONPATH=. .venv/bin/pytest tests/ -v --tb=short` | **84 passed, 0 failed, 0 skipped** (`22.90s`), including 13 real-PG/config/worker tests in `tests/test_infrastructure_security.py` and 6 in `tests/test_stage2_closure.py` |
| Role Verification | `provision_postgres_roles.py --admin-url postgresql+psycopg2://localhost:5432/veritas_ai_dev --verify-only` | `Privilege verification: ok=True, public_create_revoked=True, roles=['veritas_app', 'veritas_migrator', 'veritas_rls_definer', 'veritas_worker']` |
| Alembic Migration | `DATABASE_URL=...veritas_migrator... alembic -c backend/alembic.ini upgrade head && alembic check` | Executed strictly as non-superuser `veritas_migrator`; head `0005_privilege_separation`; `No new upgrade operations detected.` |
| Full-Stack Playwright E2E | `npx playwright test --reporter=list` (live Uvicorn on `veritas_app` PG + Redis + `next start`) | **13 passed, 0 failed, 0 skipped** (`24.2s`), **0** `500` responses in Uvicorn logs |
| Compose Config Schema | `docker compose -f docker-compose.yml [-f docker-compose.prod.yml] config -q` | Exit `0` (verified `migrate` completion dependency, `veritas_app`/`veritas_worker` runtime URLs, and `!reset []` stripping DB/Redis host ports in prod) |
| Frontend Build & Audit | `npx tsc --noEmit && npm run lint && npm audit --audit-level=high && npm run build` | Exit `0` (`0` high/critical vulnerabilities; 31 App Router entries built cleanly) |
| CI Smoke & Gate Scripts | `python ci/smoke_test.py && python ci/veritas_ci.py ...` | Exit `0` (`Smoke test passed`, `CI GATE DECISION: ALLOW`) |
| Shell & Diff Hygiene | `bash -n infra/postgres/init-roles.sh && git diff --check` | Exit `0` |

---

## 9. Unverified Environment-Dependent Checks

- **Docker Container Build & Boot:** `docker info` reports `DOCKER_RUNNING=no`. Building images, testing `docker-entrypoint-initdb.d/01-init-roles.sh` inside a fresh `postgres:15-alpine` container, live UID/GID verification (`appuser`, `nextjs`), and Compose startup/healthcheck ordering remain **unverified at container runtime**.
- **Static Linter Binaries Missing Locally:** `actionlint`, `shellcheck`, `yamllint`, and `hadolint` are not installed on this workstation (YAML parsing/SHA pinning was verified via PyYAML + `test_containers_compose_and_workflows_hardened`).
- **Remote GitHub Actions & Live Cloud Deploys:** Workflows were not executed on GitHub Actions runners (`git push` withheld), and live Render/production deployments remain unexecuted.

---

## 10. Remaining Production Blockers (Before Enterprise GA)

1. **Docker & Multi-Container Runtime Verification (`SEC-23`):** Start Docker daemon (or run in Stage 2.2 staging runner) to execute `docker compose -f docker-compose.yml up --build` and `-f docker-compose.prod.yml up` cleanly, confirming fresh-volume init, `migrate` completion gating, Redis auth, and runtime non-root UIDs.
2. **Remote CI Verification (`SEC-17`):** Commit approved changes and execute remote GitHub Actions workflows with branch protection active.
3. **Authentication UX & Email Transport (`SEC-24`):** Wire SMTP delivery and frontend UI flows for email verification, password recovery, and TOTP MFA enrollment in Stage 3.
4. **Operational & Enterprise Maturity (Stage 3/4):** Async Celery evaluation job offloading, frontend Drift/Calibration/Audit UI views, distributed tracing/Prometheus SLO alerts, automated PG backup/restore drills, and GDPR lifecycle automation.
