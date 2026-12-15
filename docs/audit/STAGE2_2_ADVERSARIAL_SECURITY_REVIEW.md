# VERITAS AI — Stage 2.2 Adversarial Infrastructure Security Review & Automated Release Gates

**Assessment Date:** December 14, 2026  
**Branch:** `security/p0-hardening` (uncommitted working tree preserved; no commits, pushes, merges, or volume resets executed)  
**Target Baselines Verified:** PostgreSQL 14.19 (`veritas_ai_dev` + disposable test DB), Alembic Head `0005_privilege_separation`, Redis (`PONG`), `88` Backend `pytest` tests (`+4` vs Stage 2.1 baseline `84`), `13` Playwright E2E tests, Docker Desktop `28.3.0` (`DOCKER_RUNNING=yes` with container start/pull blocked by environment)

---

## 1. Executive Security Assessment

Adversarial inspection and live negative testing of Stage 2.1's five-role PostgreSQL privilege architecture, `SECURITY DEFINER` boundaries, SQLAlchemy session RLS lifecycle, database provisioning, Celery distributed locks, Docker packaging, and CI pipelines uncovered **seven concrete security/reliability defects** (six resolved and verified locally in code and live PostgreSQL/Redis tests; CI runner execution and Docker container execution remain environment/remote gated).

| Domain | Classification | Summary |
| --- | --- | --- |
| Five-role PostgreSQL privilege separation & `SET ROLE` containment | **Verified** | Tested across `pg_roles`, `pg_auth_members`, `has_table_privilege`, `has_function_privilege`, and runtime `SET LOCAL ROLE` escalation failures |
| `SECURITY DEFINER` function hardening (`resolve_api_key_org_id`, `list_active_project_orgs`) | **Verified** | Verified `pg_catalog, pg_temp` search_path, `OPERATOR(pg_catalog.=)`, `[32..256]` input bounds, `pg_temp` operator/function shadow immunity |
| Pooled SQLAlchemy RLS session isolation (`after_begin` & `after_soft_rollback`) | **Verified** | Verified project switching, commit persistence, rollback context clearing, UUID validation, concurrent threads on `QueuePool(1, 1)` |
| Idempotent DB provisioning & fresh `0001`–`0005` migrations | **Verified** | Tested on a disposable fresh PostgreSQL database before/after Alembic `0001`–`0005` under non-superuser `veritas_migrator`, consecutive re-runs, and rollback recovery |
| Worker distributed Redis lock & heartbeat renewal | **Verified** | Closed TTL-to-timeout gap (`ex=240 < time_limit=300`) with `90s` TTL + `30s` Lua-token heartbeat thread & `SoftTimeLimitExceeded` handling |
| Supply-chain & static security scans (`pip-audit`, `yamllint`, `bandit`, `npm audit`) | **Verified** | Executed locally via hash-pinned [ci/requirements-ci.lock](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/ci/requirements-ci.lock) (`0` Python CVEs, `0` npm high/critical CVEs, `0` Bandit Medium/High findings, clean YAML & shell syntax) |
| Production CI release gates ([ci-release-gates.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/ci-release-gates.yml), [deploy.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/deploy.yml)) | **Implemented but untested** *(Remote Runner)* | All workflows parsed clean via `yamllint`/PyYAML, pinned to 40-char commit SHAs / SHA256 release hashes, and isolated from PR secrets; remote GitHub Actions runners unexecuted (`git push` withheld); `actionlint`/`shellcheck`/`hadolint`/`gitleaks` checked locally only by workflow definition |
| Docker runtime image builds & multi-container execution | **Blocked by environment** | Docker Desktop `28.3.0` is running (`DOCKER_RUNNING=yes`), but image pulls/builds fail TLS inspection (`auth.docker.io: x509: certificate is not trusted` behind sandbox HTTPS proxy) and `docker run` stalls at `State.Status = "created"` (`TIMEOUT_AFTER_10s`) inside the host Docker VM |

---

## 2. PostgreSQL Role and Effective Privilege Matrix

### Cluster Role & Membership Catalog Verification (`pg_roles` + `pg_auth_members`)

- **Role Memberships (`pg_auth_members` excluding `pg_*` built-ins):** `[('veritas_migrator', 'veritas_rls_definer')]` only. Neither `veritas_app` nor `veritas_worker` holds any role membership.
- **`veritas_migrator`:** `LOGIN`, `NOSUPERUSER`, `NOINHERIT`, `NOCREATEDB`, `NOCREATEROLE`, `NOBYPASSRLS`. Member (`NOINHERIT`) of `veritas_rls_definer` solely to replace `veritas_rls_definer`-owned `SECURITY DEFINER` helpers during migrations.
- **`veritas_rls_definer`:** `NOLOGIN`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `BYPASSRLS`.
- **`veritas_app` / `veritas_worker`:** `LOGIN`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOBYPASSRLS`.
- **Tested `SET LOCAL ROLE` Escalation Attempts:** `veritas_app` -> superusers / `veritas_migrator` / `veritas_rls_definer` / `veritas_worker` (`ProgrammingError`), `veritas_worker` -> superusers / sibling roles (`ProgrammingError`), `veritas_migrator` -> superusers / `veritas_app` / `veritas_worker` (`ProgrammingError`).
- **Default ACLs (`pg_default_acl`):** `veritas_migrator` has schema `public` defaults `{veritas_app=arwd/veritas_migrator}` (`r` tables, excluding `TRUNCATE`/`REFERENCES`/`TRIGGER`) and `{veritas_app=rU/veritas_migrator}` (`S` sequences), plus global (`defaclnamespace = 0`) default `{veritas_migrator=X/veritas_migrator}` (`f` functions — `PUBLIC` `EXECUTE` revoked).

### Effective Privilege Matrix (Catalog-Verified Across All 31 Tables & 3 Functions)

| Object Scope | `PUBLIC` | `veritas_app` | `veritas_worker` | `veritas_rls_definer` | `veritas_migrator` |
| --- | --- | --- | --- | --- | --- |
| Schema `public` | `USAGE` only (`CREATE` revoked) | `USAGE` only | `USAGE` only | `USAGE, CREATE` *(for owned fn updates)* | `USAGE, CREATE` |
| Standard Tenant Tables *(27 app tables)* | None | `SELECT, INSERT, UPDATE, DELETE` *(no `TRUNCATE`)* | None *(except below)* | None *(except 3 tables below)* | Owner (`ALL` + `ALTER`) |
| `projects` | None | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, UPDATE` *(`FOR UPDATE` lock)* | `SELECT` | Owner (`ALL` + `ALTER`) |
| `organizations` | None | `SELECT, INSERT, UPDATE, DELETE` | `SELECT` | `SELECT` | Owner (`ALL` + `ALTER`) |
| `api_keys` | None | `SELECT, INSERT, UPDATE, DELETE` | None | `SELECT` | Owner (`ALL` + `ALTER`) |
| `drift_reference_distributions`, `traces` | None | `SELECT, INSERT, UPDATE, DELETE` | `SELECT` | None | Owner (`ALL` + `ALTER`) |
| `drift_events` | None | `SELECT, INSERT, UPDATE, DELETE` | `SELECT, INSERT, UPDATE` | None | Owner (`ALL` + `ALTER`) |
| `audit_events` | None | **`SELECT, INSERT` only** | **`SELECT, INSERT` only** | None | Owner (`ALL` + `ALTER`) |
| `revoked_tokens` | None | **`SELECT, INSERT` only** | None | None | Owner (`ALL` + `ALTER`) |
| `alembic_version` | None | **None** | **None** | **None** | Owner (`ALL` + `ALTER`) |
| `public.app_current_org_ids()` | **None** | `EXECUTE` | `EXECUTE` | Owner | Owner (`EXECUTE`) |
| `public.resolve_api_key_org_id(text)` | **None** | `EXECUTE` | **None** | Owner (`SECURITY DEFINER`) | None direct |
| `public.list_active_project_orgs()` | **None** | **None** | `EXECUTE` | Owner (`SECURITY DEFINER`) | None direct |
| Future Tables / Functions by `veritas_migrator` | `EXECUTE` **Denied** | `SELECT, INSERT, UPDATE, DELETE` on tables; `EXECUTE` **Denied** | **None** | **None** | Owner |

*(Note: 25 tenant/project tables enforce `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`. Six auth/system tables — `alembic_version`, `users`, `organizations`, `memberships`, `revoked_tokens`, `auth_action_tokens` — do not use tenant org-context RLS; `alembic_version` is denied to runtime roles and `revoked_tokens` is append-only (`SELECT, INSERT`) for `veritas_app`.)*

---

## 3. Security-Definer Function Audit

Both `SECURITY DEFINER` helpers in [db_roles.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/db_roles.py) were audited and hardened:

- **`public.resolve_api_key_org_id(p_hashed_key text)`**:
  - Owner: `veritas_rls_definer` (`NOLOGIN, NOSUPERUSER, BYPASSRLS`). `prosecdef = True`.
  - `proconfig`: `search_path=pg_catalog, pg_temp`. All table references (`public.api_keys`, `public.projects`, `public.organizations`) and operators (`OPERATOR(pg_catalog.=)`, `pg_catalog.length`) are explicitly qualified.
  - Input bounds: enforces `p_hashed_key IS NOT NULL AND pg_catalog.length(p_hashed_key) BETWEEN 32 AND 256` (`LIMIT 1`), rejecting short, NULL, and oversized inputs in O(1).
  - ACLs: `PUBLIC` and `veritas_worker` denied (`ProgrammingError` verified); `veritas_app` granted `EXECUTE`.
  - Shadowing test: Verified creating malicious `pg_temp.length(text)` and `pg_temp.=` operator under `veritas_app` fails to intercept or trigger errors when calling `resolve_api_key_org_id(...)`, and tested NULL, `""`, `"short"`, SQLi payload, 512B, and 64KB strings cleanly returning `None`.
- **`public.list_active_project_orgs()`**:
  - Owner: `veritas_rls_definer`, `prosecdef = True`, `search_path=pg_catalog, pg_temp`, `OPERATOR(pg_catalog.=)`, returns only `(project_id uuid, organization_id uuid)` for active rows.
  - ACLs: `PUBLIC` and `veritas_app` denied (`ProgrammingError` verified); `veritas_worker` granted `EXECUTE`.

---

## 4. RLS Session-Isolation Results

Audited [rls.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/rls.py), [database.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/database.py), [deps.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/api/deps.py), [projects.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/api/v1/projects.py), and [worker.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/worker.py). Verified directly against `veritas_app` (`NOBYPASSRLS`) on PostgreSQL 14.19 in [test_infrastructure_security.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/tests/test_infrastructure_security.py) and [test_stage2_closure.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/tests/test_stage2_closure.py):

1. **Commit Persistence:** Post-`db.commit()` transactions in the same authenticated `Session` automatically re-apply authorized tenant scope via `after_begin` (fixing `db.refresh` and ORM lazy-load failures verified in full Playwright E2E).
2. **Project / Tenant Switching:** Re-calling `set_rls_organization_context` overwrites `Session.info` and transaction-local GUC cleanly; old tenant scope is no longer visible. Additionally, `resolve_project_context` (`deps.py`) and `_get_accessible_project` (`projects.py`) now narrow PostgreSQL RLS strictly to `[project.organization_id]` once a project is selected.
3. **Rollback Isolation:** Added `@event.listens_for(Session, "after_soft_rollback")` clearing `_RLS_SESSION_KEY`; verified subsequent queries after `db.rollback()` return default-deny `[]`.
4. **Teardown & Pool Reuse:** `clear_rls_organization_context(db)` + transaction-local `is_local=true` ensures reused `QueuePool(1, 0)` and concurrent `ThreadPoolExecutor` (`QueuePool(1, 1)`) sessions never bleed tenant context across requests or threads.
5. **Untrusted Input Guard:** `set_rls_organization_context` validates canonical `uuid.UUID(...)` on every element (`ValueError` on SQL injection strings before query execution), and `grep -rn "current_organization_ids"` confirmed parameterized `:org_ids` binding everywhere.

---

## 5. Database Provisioning and Migration Results

Audited [db_roles.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/db_roles.py), [provision_postgres_roles.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/scripts/provision_postgres_roles.py), [init-roles.sh](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/infra/postgres/init-roles.sh), and migrations `0001`–`0005`:

- **Pre-Migration Provisioning Fix:** Discovered and fixed a crash when running `provision_postgres_roles.py` against a blank unmigrated database (`UndefinedTable: relation "public.api_keys" does not exist`) by adding `to_regclass(...)` and `pg_proc` existence guards.
- **Disposable Fresh Database Test (`test_disposable_db_fresh_provision_migrations_idempotency_and_recovery`):** Verified creating a disposable DB (`veritas_s22_disp_*`), provisioning roles prior to migrations (`ok=True`), running full `0001`–`0005` Alembic upgrades strictly as non-superuser `veritas_migrator`, passing `alembic check`, preserving seeded rows across consecutive re-provisioning runs, rolling back simulated partial failure grants cleanly without weakening privileges, and dropping only the disposable database.
- **Existing Database Verification (`veritas_ai_dev`):** Verified non-destructive idempotency (`ok=True, public_create_revoked=True`) and `alembic upgrade head && alembic check` under `veritas_migrator` (`No new upgrade operations detected.`). Existing user data and volumes untouched.

---

## 6. Docker Runtime Results

- **Status:** **Blocked by environment** (`DOCKER_RUNNING=yes`, Docker Desktop `28.3.0`).
- **Observed Failures:**
  1. `docker build -t veritas-backend:stage22 .` failed pulling `python:3.12-slim` with `failed to fetch oauth token: Post "https://auth.docker.io/token": tls: failed to verify certificate: x509: “auth.docker.io” certificate is not trusted` because Docker Desktop's VM does not trust the host sandbox MITM proxy CA. (`node:22-alpine` is likewise uncached.)
  2. Launching an already-cached minimal container (`docker run -d --name veritas_probe_tmp redis:7-alpine sleep 5`) created the container (`State.Status = "created"`) and timed out after `10s` (`TIMEOUT_AFTER_10s`) inside the host Docker VM runtime. Temporary probe container removed immediately (`docker rm -f`).
- **Static Hardening Completed:** Added `ENV PYTHONPATH="/app"` in [Dockerfile](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/Dockerfile), `HEALTHCHECK` in [frontend/Dockerfile](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/frontend/Dockerfile), created [.dockerignore](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.dockerignore) & [frontend/.dockerignore](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/frontend/.dockerignore) excluding `.env.*`/local secrets, guarded [init-roles.sh](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/infra/postgres/init-roles.sh) against duplicate/admin role collisions, and validated `docker compose -f docker-compose.yml config -q` and `-f docker-compose.prod.yml config -q` (`Exit 0`). Runtime UIDs, inter-container networking, and container startup remain **Blocked by environment**.

---

## 7. CI/CD Improvements

- Created [ci-release-gates.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/ci-release-gates.yml) (`permissions: contents: read`, zero repo secrets exposed to PRs, zero automatic deployment, all third-party GitHub Actions pinned to 40-char commit SHAs, all scanner binaries pinned by SHA256):
  - `security_and_static_gates`: `requirements.lock` + hash-pinned [ci/requirements-ci.lock](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/ci/requirements-ci.lock) (`pip-audit`, `yamllint`, `bandit`), SHA256-verified `actionlint v1.7.12`, `shellcheck v0.10.0`, `hadolint v2.14.0`, `gitleaks v8.30.1`, and `npm audit --audit-level=high`.
  - `database_and_backend_gates`: real `postgres:15-alpine` + `redis:7-alpine` services, 5-role provisioning, `veritas_migrator` Alembic `upgrade head` & `check`, `--verify-only` check, full `pytest tests/`, `ci/smoke_test.py`, and `ci/veritas_ci.py`.
  - `frontend_and_e2e_gates`: `tsc --noEmit`, `eslint`, `next build`, and full Playwright suite against Uvicorn running as `veritas_app`.
  - `container_validation_gates`: Compose dev/prod config expansion checks (asserting zero host ports on `postgres`/`redis` in prod), `docker build` for both images, and non-root UID verification (`!= 0`).
- Updated [deploy.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/deploy.yml) (`verify_build_and_migrations`) to align with 5-role PostgreSQL provisioning and `veritas_migrator` migrations, and parameterized [test_stage2_closure.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/tests/test_stage2_closure.py) (`TEST_PG_APP_URL`/`TEST_PG_WORKER_URL` + `set_rls_organization_context` in `pg_two_tenants`) for CI portability.

---

## 8. Worker Reliability Findings

- **Defect Fixed — Lock TTL Shorter Than Task Timeout:** Stage 2.1 configured `task_time_limit=300` with Redis lock `ex=240`, risking duplicate overlapping worker execution between 240s and 300s.
- **Implemented Safeguards ([worker.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/worker.py)):**
  - Set `task_soft_time_limit=270`, `task_time_limit=300`, `task_acks_late=True`, `task_reject_on_worker_lost=True`.
  - Reduced initial crash recovery lock TTL to `90s` (`_WORKER_LOCK_TTL_SECONDS = 90`) paired with a background heartbeat thread (`_start_lock_heartbeat`, `30s` interval) renewing TTL via atomic Lua ownership check + `pexpire` and stopping cleanly on `finally`.
  - Added `SoftTimeLimitExceeded` handling returning `aborted_time_limit` while releasing the token-checked Redis lock cleanly.

---

## 9. Defects Discovered and Fixes Implemented

| # | Defect | Severity | Fix & Verification |
| --- | --- | --- | --- |
| 1 | `ALTER DEFAULT PRIVILEGES ... IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC` failed silently in PG 14 (`PUBLIC` retained `EXECUTE` on future `veritas_migrator` functions) | High | Added global `ALTER DEFAULT PRIVILEGES FOR ROLE veritas_migrator REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC` in `db_roles.py` & `init-roles.sh`, fixed `aclexplode` check in `provision_postgres_roles.py`, verified with `test_postgres_no_role_escalation_and_effective_privilege_matrix` |
| 2 | `provision_postgres_roles.py` crashed on fresh unmigrated DBs (`UndefinedTable: public.api_keys`) | High | Guarded `HARDENED_DB_FUNCTIONS_SQL` & `RECONCILE_PRIVILEGES_SQL` with `to_regclass(...)` and `pg_proc` checks; verified in `test_disposable_db_fresh_provision_migrations_idempotency_and_recovery` |
| 3 | `SECURITY DEFINER` fns lacked `pg_temp` last + explicit `OPERATOR(pg_catalog.=)` + upper input bound; `revoked_tokens` allowed `UPDATE/DELETE` by `veritas_app` | Medium | Pinned `search_path = pg_catalog, pg_temp`, `OPERATOR(pg_catalog.=)`, `BETWEEN 32 AND 256` length bound, revoked `UPDATE/DELETE/TRUNCATE` on `revoked_tokens` from `veritas_app` |
| 4 | `Session.rollback()` retained stale `_RLS_SESSION_KEY` on `Session.info`, and multi-org requests kept broad org scope after project resolution | Medium | Added `after_soft_rollback` cleanup + UUID strict validation in `rls.py`; narrowed RLS context in `deps.py` & `projects.py`; verified in `test_rls_project_switch_rollback_and_concurrent_sessions` |
| 5 | Worker Redis lock TTL (`240s`) < `task_time_limit` (`300s`) allowed overlap window | Medium | Switched to `90s` lock + `30s` Lua-checked heartbeat + `task_soft_time_limit=270` in `worker.py`; verified in `test_worker_lock_heartbeat_renewal_and_soft_timeout` |
| 6 | Backend image omitted `ENV PYTHONPATH="/app"`, build contexts lacked `.dockerignore` (exposing `frontend/.env.local`), and `init-roles.sh` allowed role-name collisions | Medium | Added `PYTHONPATH="/app"`, `.dockerignore`, `frontend/.dockerignore`, frontend `HEALTHCHECK`, and role collision guards in `init-roles.sh` |
| 7 | `provision_postgres_roles.py` triggered 2 Bandit `[B608]` Medium SQL f-string findings; `test_stage2_closure.py` hardcoded local PG passwords | Low | Replaced f-strings in `_ensure_roles` with `set_config` GUCs (`0` Bandit Medium/High findings); parameterized `test_stage2_closure.py` DB URLs |

---

## 10. Regression Test Evidence (All Post-Final-Edit)

| Gate / Tool | Observed Result | Comparison vs Baseline |
| --- | --- | --- |
| `PYTHONPATH=. .venv/bin/pytest tests/ -v --tb=short` | **88 passed, 0 failed, 0 skipped** (`30.76s`) | `+4` new Stage 2.2 test functions (`17` total in [test_infrastructure_security.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/tests/test_infrastructure_security.py) vs `13` in Stage 2.1; `84 -> 88`) |
| `npx playwright test --reporter=list` (live Uvicorn as `veritas_app` + Redis + `next start`) | **13 passed, 0 failed, 0 skipped** (`29.7s`), `0` HTTP `500` responses in `/tmp/veritas_s22_e2e_be.log` | Matched `13/13` baseline |
| `alembic -c backend/alembic.ini upgrade head && check` (as `veritas_migrator`) | Head `0005_privilege_separation`; `No new upgrade operations detected.` | Matched `0005` baseline |
| `provision_postgres_roles.py --verify-only` | `ok=True`, `public_create_revoked=True`, `roles=['veritas_app', 'veritas_migrator', 'veritas_rls_definer', 'veritas_worker']` | Expanded checks for `pg_auth_members` & global function ACL |
| Frontend `tsc --noEmit`, `npm run lint`, `npm audit --audit-level=high`, `npm run build` | Exit `0` (`0` errors, `0` warnings, `0` npm vulnerabilities, `31` App Router entries) | Matched clean baseline |
| Hash-pinned `pip-audit`, `yamllint`, `bandit -r backend/app/ ci/ -ll`, `bash -n`, `git diff --check` | `0` Python CVEs, `0` YAML lint errors, `0` Bandit Medium/High issues, clean shell & diff | Newly executed Stage 2.2 scans |
| `ci/smoke_test.py` & `ci/veritas_ci.py` | Exit `0` (`Smoke test passed`, `CI GATE DECISION: ALLOW`) | Matched baseline |
| `docker compose config -q` (dev & prod) | Exit `0` | Matched baseline |

---

## 11. Remaining Blockers

1. **Docker Container Build & Boot (`DOCKER_RUNNING=yes`, runtime blocked):** Requires running `docker compose` / `ci-release-gates.yml` outside the session proxy TLS interception / wedged local VM container runtime to build `python:3.12-slim` + `node:22-alpine` and observe live multi-container startup, UIDs, and `01-init-roles.sh` inside Docker.
2. **Remote GitHub Actions Runners:** Commit/push intentionally withheld; [ci-release-gates.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/ci-release-gates.yml) and updated [deploy.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/deploy.yml) have not yet executed on GitHub `ubuntu-latest` runners (`actionlint`/`hadolint`/`gitleaks`/`shellcheck` binary steps require remote CI or clean Linux host).
3. **Stage 3 Functional Gaps (Out of Scope Here):** Self-serve MFA enrollment UI, outbound SMTP delivery for verification/reset, async Celery regression worker migration, observability/alerting UI, and backup/restore automation remain Stage 3 items.

---

## 12. Updated Release Recommendation

**Recommendation: CONDITIONAL GO for Commit Review & CI/Staging Gate Execution; NO-GO for Unrestricted Enterprise Production GA Until External Container & CI Runtime Gates Pass.**

Database privilege separation, `SECURITY DEFINER` hardening, session-level RLS pool isolation, non-destructive idempotent provisioning, worker lock heartbeats, and static supply-chain security (`pip-audit`, `bandit`, `npm audit`) are **verified passing locally (`88/88` pytest, `13/13` E2E)**. Before enterprise production promotion, execute the new [ci-release-gates.yml](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/.github/workflows/ci-release-gates.yml) pipeline on a clean GitHub Actions runner (and run Docker container runtime verification outside the blocked local Docker VM/proxy environment).
