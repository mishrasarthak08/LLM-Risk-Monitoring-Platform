# VERITAS AI — Production Readiness Assessment (Stage 1)

**Target System:** VERITAS AI (`v2.0.0`) — FastAPI + Next.js `14.2.15` + PostgreSQL/SQLite + Celery/Redis + Google Gemini + Python/TypeScript SDKs  
**Executive Verdict:** **DO NOT DEPLOY TO ENTERPRISE OR MULTI-TENANT PRODUCTION (BLOCKED — 8 Critical, 15 High Security & Integrity Blockers).**  
**Appropriate Current Classification:** Polished UI Prototype / Single-Tenant Proof-of-Concept.

---

## 1. Purpose & Assessment Honesty Disclosure

An attractive, responsive frontend build and `57/57` passing unit/API tests do not equal enterprise readiness. During this Stage 1 read-only audit:
- Re-running the existing test baseline confirmed `.venv/bin/pytest tests/ -q` passes **57/57** tests (with a deprecation warning on `pytest-asyncio` fixture loop scope and non-blocking legacy `monitoring/tracing/async_writer.py` background thread errors), and `npm run lint --prefix frontend` passes with **0** warnings or errors. `frontend/e2e/veritas_verification.spec.ts` lists **8** Playwright UI tests (not re-executed inside Stage 1).
- However, isolated in-memory exploit verification proved that unauthenticated fallback impersonation, cross-tenant prompt read/write hijacking, cross-tenant dataset poisoning, cross-tenant evaluation execution, zero-membership user authorization bypass, RBAC bypass (`VIEWER` minting keys), default JWT forgery (`no exp`), and wildcard CORS credential reflection all succeed (`HTTP 200 OK`) against the current FastAPI implementation.

---

## 2. Evaluation Across All 12 Production-Readiness Dimensions

### 2.1 Security — **NOT READY (Critical Blockers)**
- **Tenant Isolation & AuthN/AuthZ:** Multi-tenant enforcement fails on `POST /api/v1/prompts/diff` (`SEC-01`), `POST /api/v1/prompts/{id}/versions` (`SEC-02`), `POST /api/v1/datasets/{id}/import-jsonl` (`SEC-07`), `POST /api/v1/regressions/*` (`SEC-08`), `POST /api/v1/calibration/run` (`SEC-09`), and globally for zero-membership users (`SEC-03`) and missing/invalid auth credentials (`SEC-04`). `Membership.role` is unverified (`SEC-10`), `X-API-Key` lacks scopes/expiry (`SEC-11`), and `localStorage` holds 7-day JWTs forged easily under the hardcoded dev `SECRET_KEY` (`SEC-05`, `SEC-13`).
- **Headers & Supply Chain:** Zero CSP/HSTS/XFO/nosniff headers on both servers (`SEC-15`), wildcard CORS + `allow_credentials=True` (`SEC-06`), `12` frontend `npm audit` vulnerabilities (`next 14.2.15`, `SEC-12`), `ecdsa 0.19.2` / `python-jose 3.5.0`, CI shell injection (`SEC-17`), and incomplete PII/secret redaction (`SEC-16`).

### 2.2 Architecture — **PROTOTYPE-GRADE / SPLIT PERSONALITY**
- **Two Disconnected Codebases:** The repository actively runs `backend/app/*`, yet still ships legacy parallel modules (`monitoring/tracing/async_writer.py`, `monitoring/drift/scheduler_job.py`, `monitoring/judge/scorer.py`, `monitoring/db/*`, `app/client.py`, `dashboard/streamlit_app/queries.py`). `deploy.yml` migrates `monitoring/db/` instead of `backend/app/models/`, and `tests/load/test_queue_saturation.py` tests the legacy queue rather than FastAPI ingest.
- **UI vs Backend Contract Drift:** `frontend/src/lib/api.ts:358-363` sends `text/plain` to `POST /datasets/{id}/import-jsonl`, which fails with `HTTP 422` against FastAPI's two-`Body(...)` parameter signature ([datasets.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/api/v1/datasets.py#L60-L61)). `frontend/Dockerfile:18` expects `output: "standalone"` which is omitted from `frontend/next.config.mjs`. `docker-compose.yml:73` sets browser `NEXT_PUBLIC_API_URL` to non-routable Docker hostname `http://backend:8000/api/v1`.

### 2.3 Maintainability — **MODERATE TO LOW**
- **Strengths:** Clean domain model separation across `models/`, `schemas/`, `services/`, and `api/v1/`, strict TypeScript interfaces in `frontend/src/lib/api.ts`, and `yaml.safe_load` usage everywhere.
- **Debt:** Over-long monolithic React pages (e.g., `evaluations/page.tsx` >1,150 lines, `traces/page.tsx`, `dashboard/page.tsx`), suppressed build-time linting (`next.config.mjs:4`), open-range Python requirements (`>=`) with zero lockfile, dead unused helpers (`frontend/src/lib/utils.ts`), and hardcoded domain rubrics (`DEFAULT_CREDIT_MEMO_RUBRIC`) embedded into generic API evaluation services (`regression_service.py:107`).

### 2.4 Reliability — **NOT READY (Critical Data-Loss & Hang Risks)**
- **Blocking Web Calls on External LLM:** `POST /regressions/run` and `/evaluate-suite` invoke Gemini synchronously inside FastAPI HTTP handlers (`regressions.py:33-101`) with zero HTTP timeouts (`gemini.py:50-56`), up to 5 retry loops (`gemini.py:37,88-91`), and zero circuit breakers. Under Gemini latency spikes or 429 outages, web workers hang indefinitely while holding open DB sessions.
- **Audit Race & Non-Atomicity:** Concurrent audit writes fail with `UniqueViolation` / `IntegrityError` (`audit_service.py:30-39`), and audit commits execute outside caller transactions (`prompt_service.py:92->96`), breaking transactional consistency.
- **Fail-Open Evaluation & Broken SDK Flush:** `deterministic.py:18` returns `PASS (1.0)` on empty output; Python SDK `flush()` checks `_queue.empty()` instead of `_queue.join()`; TS SDK `maxRetries` is non-functional.

### 2.5 Performance — **UNMEASURED AT SCALE; STRUCTURAL BOTTLENECKS IDENTIFIED**
*(No synthetic throughput numbers invented — bottlenecks below are derived directly from source code.)*
- **DB Commit on Every API Key Request:** `deps.py:57-58` executes an `UPDATE api_keys` + `db.commit()` synchronously inside `get_current_project` on **every single authenticated `X-API-Key` trace ingestion request**, creating row-lock serialization and WAL amplification under ingestion traffic.
- **In-Memory Full Scans & N+1 Queries:** `drift_service.py:32-36` and `worker.py:81-85` load all 24h `Trace` rows (including full `input_payload` & `output_text`) into Python RAM rather than aggregating lengths/rates in SQL (`func.length`, `COUNT(*) FILTER`). `report_service.py:35-56` performs `N+1` DB queries per prompt and per dataset. List endpoints (`/prompts`, `/datasets`, `/regressions`, `/drift/events`) lack pagination limits.
- **Sequential Unbatched LLM Calls:** `execute_regression_run` loops case-by-case calling candidate generation + baseline generation + `5` sequential judge dimensions (`2 + 10 = 12` sequential network round-trips per benchmark row) with zero concurrency bounding or queue offloading.

### 2.6 Scalability — **SINGLE-NODE BOUNDED**
- `render.yaml:18` defaults production to local `sqlite:///./veritas_ai.db` (single-writer file lock, zero horizontal scaling, lost on container restart) and `redis://localhost:6379/0` without a Redis cluster/instance.
- FastAPI SQLAlchemy `create_engine` ([database.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/core/database.py#L21-L26)) uses default small pool settings (`QueuePool` size=5) with zero connection/statement timeouts and no read/write replica routing or PgBouncer awareness.
- Zero per-tenant rate limits, trace ingestion quotas, or Celery tenant partitioning exist to isolate noisy neighbors.

### 2.7 Database Integrity — **FAIL (No Migrations, No RLS, Racy Sequences)**
- Active backend relies on `Base.metadata.create_all(bind=engine)` inside FastAPI startup ([main.py](file:///Users/SarMish/LLM-Risk-Monitoring-Platform-1/backend/app/main.py#L32)) rather than versioned Alembic migrations, meaning schema changes cannot safely alter existing tables in production.
- No PostgreSQL Row-Level Security (RLS) policies exist; foreign keys lack `ondelete` handlers across `EvaluationRun`, `RegressionRun`, and `CalibrationRun` (blocking clean tenant cascade deletion); and circular `active_version_id` pointers omit FK constraints.
- Zero backup, PITR, or restore drills exist in repository or automation.

### 2.8 Observability — **MINIMAL / INSUFFICIENT FOR INCIDENT TRIAGE**
- Although `main.py:57` reads `# Request correlation ID & timing middleware`, only `X-Process-Time-Sec` and `X-Platform` headers are emitted (`lines 63-64`) — no `X-Request-ID` / trace correlation ID is generated, bound to structured logs, or propagated to Celery/Gemini/PostgreSQL.
- `backend/app/` uses ad-hoc `print()` (`main.py:34`) instead of structured JSON logging; `/health` (`main.py:69-76`) returns static `"HEALTHY"` without checking Postgres or Redis readiness; Prometheus metrics, OpenTelemetry instrumentation, error-rate SLO dashboards, and alerting channels are absent.

### 2.9 Testing — **INSUFFICIENT FOR SECURITY & PRODUCTION CONFIDENCE**
- Current coverage (`57` pytest, `8` Playwright listed):
  - **Strong points:** Core statistical functions (`test_drift_detectors.py`, `test_statistical_detectors.py`, `test_comparator.py`) and audit tampering on single-thread SQLite (`test_audit_integrity.py`) have clean assertions.
  - **Critical blind spots:** `test_api_endpoints.py` relies on unauthenticated `demo@bank.com` fallback; `test_tenant_isolation.py` skips IDOR on prompts/datasets/evals/calibration/API-keys and explicitly tolerates HTTP `200` on revoked keys (`lines 124-128`); concurrency tests, negative input/fuzz tests, PostgreSQL migration tests, and SAST/DAST/dependency/secret CI gates are **absent**.

### 2.10 Accessibility — **PARTIAL**
- **Positive:** `eslint` (`next/core-web-vitals` + `next/typescript`) passes cleanly (`0` errors/warnings); custom `Modal` implements Escape handling and focus management; UI uses semantic landmarks and Tailwind tokens.
- **Gaps:** No automated `axe-core` WCAG verification runs in Playwright (`veritas_verification.spec.ts`); API failures swallowed by `.catch(() => [])` suppress error `role="alert"` feedback across 6 pages; destructive key revocation lacks confirmation workflow (`projects/page.tsx:334-343`); timestamps omit explicit timezone labels and `p_value: null` displays `"0.0000"` (`dashboard/page.tsx:584`).

### 2.11 Deployment Readiness — **BROKEN / UNSAFE**
- **Broken CI/CD Pipeline:** `.github/workflows/deploy.yml` runs undefined `make migrate`, migrates legacy `monitoring/db/` instead of `backend/app/`, attempts a nonexistent Streamlit deployment, and lacks frontend build/lint/E2E gates. PR workflows suffer shell injection (`on_golden_set_change.yml`) and secret exposure (`on_prompt_change.yml`).
- **Unsafe Container & Render Manifests:** Containers run as `root`, frontend Dockerfile fails standalone build without `output: "standalone"`, compose hardcodes credentials and exposes DB/Redis ports, and `render.yaml` deploys production onto SQLite + wildcard CORS.

### 2.12 Operational Maturity — **NOT ESTABLISHED**
- Missing essential SaaS/enterprise operational foundations: SLIs/SLOs, error budgets, key compromise/breach IR runbook, customer data retention/TTL policies, GDPR export/deletion APIs, password reset / email verification / MFA, team invitation & RBAC admin UI, legal/privacy trust artifacts, and formal threat modeling.

---

## 3. Enterprise Deployment Go-Live Gate Criteria (Must Pass Before Production)

No production or external customer pilot may launch until **all** criteria below pass independent Stage 3 verification:

1. **Zero Critical / High Security & Tenant Isolation Defects (`P0` Complete):**
   - Demo/unauthenticated fallback removed cleanly in non-dev environments (`401` on missing/invalid JWT or `X-API-Key`).
   - Zero-membership bug fixed (`403` fail-closed); RBAC roles (`OWNER`/`ADMIN`/`MEMBER`/`VIEWER`) and `APIKey` scopes/expiry enforced server-side across 100% of routes.
   - `project_id` ownership joins verified on every prompt, dataset, regression, evaluation, calibration, trace, and export operation, reinforced by PostgreSQL RLS in production.
   - JWT `SECRET_KEY` required via environment/KMS (`python-jose` replaced with `PyJWT`), strict `exp`/`iss`/`aud`/`jti` checks enabled, and `CORS_ORIGINS` restricted to explicit allowlisted HTTPS origins.
   - Browser auth migrated from `localStorage` to `HttpOnly; Secure; SameSite=Lax` cookie/BFF session with CSRF protection and Next.js server route guards.
2. **Data Integrity & Database Readiness:**
   - Unified Alembic migration history managing `backend/app/models/*` (removing startup `create_all` in production); PostgreSQL required in production (startup fails if `sqlite://` with `ENVIRONMENT=production`).
   - Atomic transaction boundaries combining domain writes + locked/serializable audit sequence append; verified PostgreSQL backup + PITR restore test passing.
3. **AI & Privacy Guardrails:**
   - Complete PII/secret redactor (`email`, `sk-ant-`, `sk-proj-`, `Bearer`, JWT, `error_message`, SDK string `output_text`) verified across DB & logs.
   - Fail-closed deterministic evaluator; clamped judge scores + structured nonce delimiters; LLM HTTP timeouts, per-tenant token/cost budgets, and Redis rate limiting verified under fault injection.
4. **Supply Chain, Containers & CI/CD Hardening:**
   - `npm audit` Critical/High count = `0` (`next` upgraded cleanly past `14.2.35+` / patched LTS); pinned Python lockfile + `pip-audit` clean; `on_golden_set_change.yml` & `on_prompt_change.yml` hardened with zero injection/PR secret leaks; non-root containers + HTTP security headers (`CSP`, `HSTS`, `XFO`, `nosniff`) verified live.
5. **Independent Verification Suite Passing Without Weakened Assertions:**
   - Expanded negative, cross-tenant, RBAC, concurrency (PostgreSQL), Playwright E2E + `axe-core`, and CI security scan gates passing with zero skipped or relaxed assertions.

---

## 4. Audit Scope & Known Limitations Disclosed

- **External Cloud Control Planes:** Cloud IAM roles, Render/Vercel secret vault ACLs, DNS/TLS termination settings, and external billing alerts were not inspectable from local workspace files (`G.70` marked `NOT VERIFIED`).
- **Historical Git Secret Entropy Scan:** `gitleaks` / `trufflehog` / `pip-audit` / `bandit` / `trivy` binaries are not installed in this environment; working-tree git file paths and active source constants were inspected directly, while full git-object history scanning remains pending tool installation.
- **Live PostgreSQL & Redis Stress Testing:** Local verification proved backend exploitability using isolated in-memory SQLite (`StaticPool`) and live HTTP headers against `127.0.0.1:8000` / `localhost:3000`; live multi-process PostgreSQL load/PITR tests require provisioned Postgres/Redis containers in Stage 2/3.
