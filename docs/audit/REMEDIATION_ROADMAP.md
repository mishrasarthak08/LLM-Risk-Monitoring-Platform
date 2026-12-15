# VERITAS AI — Sequenced Remediation Roadmap (Stage 2 & Stage 3)

This roadmap translates every verified audit finding (`SEC-01` through `SEC-29`) and all failing 100-point checklist items into a strictly ordered engineering program. Fixes are sequenced by blast radius and technical dependency so remediation does not break functioning workflows or introduce regressions.

> [!IMPORTANT]
> **Execution Rule for Stage 2:** Every fix must ship paired with automated negative/regression tests verifying both the blocked exploit and preserved valid workflow. Existing test assertions in `tests/test_api_endpoints.py` and `tests/test_tenant_isolation.py` that currently depend on unauthenticated `demo@bank.com` fallback must be updated cleanly to send real tenant credentials and expect `HTTP 401` on missing/revoked keys — never weaken security checks to keep legacy tests green.

---

## Priority Matrix & Execution Dependencies

```text
[P0-01 Auth Fail-Closed & Zero-Membership Fix]
        |---> [P0-02 Tenant Ownership Joins (Prompts/Datasets/Evals/Calibration)]
        |---> [P0-03 RBAC Roles + API Key Scopes & Expiry]
        |---> [P0-04 Secret Management + PyJWT + Cors/Headers]
                     |
                     +---> [P1-01 Next.js Upgrade & Cookie/Middleware Auth]
                     +---> [P1-02 Alembic Unification & Atomic Audit Locking]
                     +---> [P1-03 PII Redaction & AI Judge / Timeout / Rate Limits]
                     +---> [P1-04 CI/CD Shell Injection, Secret Isolation & Docker Hardening]
                                  |
                                  +---> [P2 Async Offloading, Dataset/UI Fixes, Negative & Postgres Tests]
                                  +---> [P3 Observability, SLOs, Retention/GDPR, IR & Cleanup]
```

---

## Phase P0 — Immediate Security & Tenant-Isolation Blockers (Deploy Freeze Until Fixed)

### P0-01: Remove Unauthenticated Demo Fallback & Fix Zero-Membership Authorization Bypass
- **Resolves:** `SEC-03`, `SEC-04` | **Checklist:** A.1, B.11–14, B.17, B.20
- **Affected Files:** `backend/app/api/deps.py`, `backend/app/api/v1/projects.py`, `backend/app/api/v1/auth.py`
- **Dependencies:** None (Foundation prerequisite for all tenant & RBAC fixes)
- **Engineering Changes:**
  1. Remove automatic `demo@bank.com` lookup from `get_current_user`; require valid Bearer token returning `HTTP 401` when absent.
  2. In `get_current_project`: if `X-API-Key` is provided and invalid, inactive, or expired, raise `HTTP 401` immediately instead of falling through; remove demo project fallback (`credit-memo-underwriting` / `Project.first()`).
  3. Always treat authenticated `user_org_ids = [m.organization_id for m in current_user.memberships]`; fail closed (`HTTP 403`) whenever `memberships` is empty in both `get_current_project` and `_get_accessible_project`.
  4. Restrict optional local dev seeding strictly to CLI scripts (`seed_demo_data.py`), never implicit unauthenticated request resolution.
- **Required Regression Tests:** Unauthenticated requests and invalid/revoked `X-API-Key` headers return `401` on all non-public endpoints; zero-membership user receives `403` across `/projects`, `/api-keys`, `/traces`, `/prompts`, `/datasets`, `/regressions`, `/drift`, `/calibration`, `/audit`, and `/reports`.

### P0-02: Enforce `project_id` Ownership Across All Prompt, Dataset, Evaluation, Calibration & Annotation Services
- **Resolves:** `SEC-01`, `SEC-02`, `SEC-07`, `SEC-08`, `SEC-09` | **Checklist:** B.11–14, B.17, E.45–46, E.49
- **Affected Files:** `backend/app/api/v1/prompts.py`, `prompt_service.py`, `dataset_service.py`, `regression_service.py`, `calibration_service.py`, `trace_service.py`
- **Dependencies:** `P0-01`
- **Engineering Changes:**
  1. Add `project: Project = Depends(get_current_project)` and user auth on `POST /api/v1/prompts/diff`; join `Prompt` asserting both `version_a_id` and `version_b_id` belong to `project.id`.
  2. Require `Prompt.project_id == project_id` in `create_prompt_version` before inspecting versions or publishing; require `Dataset.project_id == project_id` in `import_dataset_version_from_jsonl`.
  3. Join `Prompt`, `Dataset`, and `Evaluator` validating `project_id == project.id` in `execute_regression_run`, `execute_suite_evaluation`, and `execute_calibration_run`; validate optional FKs (`trace_id`, `dataset_case_id`, `prompt_version_id`, `model_config_id`) match `project_id` in `record_human_annotation` and `ingest_trace`.
- **Required Regression Tests:** Two-tenant cross-access matrix verifying Tenant A gets `404` on Tenant B IDs across `/prompts/diff`, `/prompts/{id}/versions`, `/datasets/{id}/import-jsonl`, `/regressions/run`, `/regressions/evaluate-suite`, `/calibration/run`, and `/calibration/annotations`, with DB state verified untouched.

### P0-03: Implement Server-Side RBAC & API Key Scopes / Expiry / HMAC Hashing
- **Resolves:** `SEC-10`, `SEC-11` | **Checklist:** B.15, B.18, D.34–36, D.38
- **Affected Files:** `backend/app/models/tenant.py`, `backend/app/core/security.py`, `backend/app/api/deps.py`, all `backend/app/api/v1/*.py`
- **Dependencies:** `P0-01`
- **Engineering Changes:**
  1. Add `require_roles(...)` dependency inspecting `Membership.role` for the resolved project's `organization_id`: restrict API-key management, prompt publish, gate overrides, and project deletion/admin settings to `OWNER`/`ADMIN`; read-only GETs to `VIEWER`; dev writes/evals/triage to `OWNER`/`ADMIN`/`MEMBER`.
  2. Separate machine `X-API-Key` auth from user control-plane auth: add `scopes` (`["traces:write"]`, `["ci:run"]`) and `expires_at` to `APIKey`; reject `X-API-Key` on UI/admin/prompt-publish/report endpoints; update `last_used_at` asynchronously or throttled (never committing inside read dependency).
  3. Upgrade `hash_api_key` to HMAC-SHA256 keyed with server pepper (`API_KEY_PEPPER`).
- **Required Regression Tests:** Role matrix tests (`VIEWER`, `MEMBER`, `ADMIN`, `OWNER`) verifying `403` on unauthorized mutations; scoped `traces:write` key returning `403` on `/prompts/*/versions`, `/projects/*/api-keys`, and `/reports/*`; expired key returning `401`.

### P0-04: Eliminate Default `SECRET_KEY`, Replace `python-jose` with `PyJWT`, Harden JWT & Fix CORS
- **Resolves:** `SEC-05`, `SEC-06` | **Checklist:** A.5, A.7, C.28, D.31, D.38, G.61
- **Affected Files:** `backend/app/core/config.py`, `backend/app/core/security.py`, `backend/app/main.py`, `render.yaml`, `requirements.txt`
- **Dependencies:** None (Can execute alongside `P0-01`)
- **Engineering Changes:**
  1. Remove hardcoded fallback `SECRET_KEY` and wildcard `"*"` from `CORS_ORIGINS` (`config.py:21,56` and `render.yaml:14`). Fail startup cleanly when `ENVIRONMENT != "development"` and `SECRET_KEY` is missing, weak (<32 bytes), or `CORS_ORIGINS` contains `"*"` with `allow_credentials=True`.
  2. Replace `python-jose` (`ecdsa` CVE-2024-23342) with `PyJWT[crypto]`; enforce `exp`, `iss`, `aud`, `iat`, `jti`, reduce access-token TTL (15–30 min), handle malformed `sub` UUID safely (`401`), and reject `alg=none` or missing `exp`.
  3. Guard `/docs`, `/redoc`, and `openapi_url` off when `ENVIRONMENT == "production"`, add `TrustedHostMiddleware`, and forbid SQLite DB URLs when `ENVIRONMENT == "production"`.
- **Required Regression Tests:** Production-config startup failure test with default `SECRET_KEY` or wildcard CORS or SQLite; JWT tests verifying missing-`exp`, wrong-`iss`/`aud`, expired, `alg=none`, and malformed-`sub` tokens all return `401`; CORS preflight rejecting untrusted origins.

---

## Phase P1 — High-Impact Security, Privacy, AI Safety, CI/CD & Database Integrity

### P1-01: Upgrade `next` (`14.2.15` -> Patched LTS), Add HttpOnly Auth & Security Headers
- **Resolves:** `SEC-12`, `SEC-13`, `SEC-14`, `SEC-15` | **Checklist:** A.1, A.6, A.8, C.24, G.61, G.68
- **Affected Files:** `frontend/package.json`, `frontend/package-lock.json`, `frontend/next.config.mjs`, `frontend/src/middleware.ts` (new), `frontend/src/app/layout.tsx`, `frontend/src/app/(auth)/*`, `frontend/src/lib/api.ts`, `frontend/src/components/layout/Header.tsx`, `frontend/src/app/(app)/projects/page.tsx`
- **Dependencies:** `P0-04`
- **Engineering Changes:**
  1. Upgrade `next`, `eslint-config-next`, and transitive `cross-spawn`/`postcss`/`glob` so `npm audit --audit-level=high` reports `0` vulnerabilities. Remove `eslint: { ignoreDuringBuilds: true }` from `next.config.mjs`.
  2. Implement `HttpOnly; Secure; SameSite=Lax` cookie session + short access + rotating refresh token (with `/auth/logout` backend revocation and CSRF defense), eliminating `localStorage` JWT storage; add Next.js `middleware.ts` + server/layout session checks redirecting unauthenticated `(app)/*` routes to `/login` cleanly; add global `401` interceptor + `ProjectContext` reset on sign-out.
  3. Set `poweredByHeader: false` and explicit `HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and strict nonce-based `Content-Security-Policy` (refactoring `layout.tsx` theme script for CSP nonce compatibility) on both Next.js and FastAPI.
  4. Clear `mintedRawKey` immediately on modal close and `handleSelectProject` switch (`projects/page.tsx`).
- **Required Regression Tests:** `npm audit` clean; Playwright verification of unauthenticated `/dashboard` redirect -> `/login`, `401` expiry redirect, security header assertions, and `mintedRawKey` state clearing across project switches.

### P1-02: Unify Alembic Migrations, Atomic Audit Locking, PostgreSQL RLS & Safe Constraints
- **Resolves:** `SEC-23` (DB parts), `SEC-26` | **Checklist:** F.51–54, F.57–60, I.86, I.89
- **Affected Files:** `backend/app/main.py`, `backend/app/core/database.py`, `backend/app/services/audit_service.py`, `backend/app/services/*_service.py`, `backend/app/models/*.py`, `alembic.ini` / `backend/migrations/` (new)
- **Dependencies:** `P0-02`
- **Engineering Changes:**
  1. Create a clean canonical Alembic migration environment under `backend/` covering all active models (`backend/app/models/*`); remove `Base.metadata.create_all()` from production FastAPI startup (`main.py:32`); retire or migrate away from `monitoring/db/` schema duplication.
  2. Fix `audit_service.py`: serialize consistently (`default=str` everywhere), acquire project-level row lock (`SELECT ... FOR UPDATE` on `Project` in Postgres) inside the caller's DB transaction without premature intermediate `db.commit()` calls, and make domain mutations + audit ledger writes strictly atomic (`prompt_service.py`, `dataset_service.py`, `regression_service.py`, `calibration_service.py`, `drift_service.py`). Apply same row-lock protection to version numbering in prompts/datasets.
  3. Configure PostgreSQL `connect_timeout`, `statement_timeout`, `sslmode=require` (prod), add missing `ondelete` & FK constraints, implement PostgreSQL RLS policies (`app.current_organization_ids`), and script/verify encrypted `pg_dump` / PITR restore testing.
- **Required Regression Tests:** Alembic `upgrade head` -> `downgrade` -> `upgrade` CI test on real PostgreSQL container; concurrency pytest test launching 10 parallel mutations under one project verifying sequential `1..N` audit events and `verify_audit_chain()["is_valid"] is True`; RLS cross-tenant query denial test against PostgreSQL.

### P1-03: Comprehensive PII Redaction, Prompt-Injection Isolation, Evaluator Hardening, Timeouts & Quotas
- **Resolves:** `SEC-16`, `SEC-18`, `SEC-19`, `SEC-20`, `SEC-21`, `SEC-27`, `SEC-29` | **Checklist:** C.21–22, C.26, C.29, D.33, D.39, E.41–43, E.48, E.50, H.71–74, H.78–80
- **Affected Files:** `backend/app/core/redactor.py`, `trace_service.py`, `sdk/python/veritas/{client.py,tracer.py,redactor.py}`, `sdk/typescript/src/index.ts`, `backend/app/evaluators/{judge.py,deterministic.py}`, `backend/app/providers/gemini.py`, `backend/app/services/{regression_service.py,report_service.py,dataset_service.py}`, `backend/app/schemas/*.py`, `backend/app/api/v1/{auth.py,datasets.py,reports.py}`, `monitoring/drift/scheduler_job.py`
- **Dependencies:** `P0-01`, `P0-02`
- **Engineering Changes:**
  1. Wire `EMAIL_PATTERN`, `sk-ant-`, `sk-proj-`, `Bearer`, JWTs, AWS/GitHub keys, and Luhn-checked PANs into backend, Python SDK (`log_output` strings & `error_message`), TS SDK, and structured loggers; scrub `Trace.error_message`, `Span.error_message`, `drift` notes, and `audit` payloads.
  2. Harden AI Judge & Determinism: move rubric prompts to `system_instruction`, wrap untrusted payloads/outputs in nonce-delimited untrusted data tags, enforce Gemini JSON `response_schema`, clamp parsed scores strictly to `[min, max]` rejecting `NaN`/`Inf`, fix `deterministic.py:18` fail-open (`passed=False` when `candidate_output` empty and `must_mention` present), and honor custom project rubrics & low-`N` warnings cleanly.
  3. Add explicit HTTP/async timeouts to `GeminiProvider`, circuit breaker + concurrency semaphore, per-tenant LLM token/cost budget caps, Redis sliding-window rate limits (including `/login`, `/register`, `/traces/ingest`), ASGI max payload size middleware, Pydantic `extra="forbid"` + strict `max_length`/`Literal`/URL validators, and CSV formula sanitization (`report_service.py`) + validated `Content-Disposition` slug.
  4. Enforce HTTPS for non-localhost SDK URLs, disable 30x redirect credential forwarding in Python SDK, replace `_queue.empty()` flush with `_queue.join()`, and implement TS SDK retries & `flush()`.
- **Required Regression Tests:** Redaction matrix (emails, `sk-ant-`, `sk-proj-`, string outputs, error tracebacks); empty-output deterministic failure (`score=0.0`); judge score injection boundary (`[0, max]`); Gemini hung-request timeout recovery; `429` rate limit & `413` oversized upload; CSV formula neutralization; SDK `https://` enforcement & redirect blocking.

### P1-04: Harden CI/CD Workflows, Lock Python Dependencies & Harden Containers
- **Resolves:** `SEC-12` (lockfiles), `SEC-17`, `SEC-23`, `SEC-28` | **Checklist:** C.25, G.62–67, G.69, I.84, I.90
- **Affected Files:** `.github/workflows/{deploy,on_prompt_change,drift_scheduler,on_golden_set_change}.yml`, `Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `render.yaml`, `Makefile`, `pyproject.toml`, `requirements.txt`, `requirements.lock` (new)
- **Dependencies:** `P0-04`, `P1-01`, `P1-02`
- **Engineering Changes:**
  1. Fix command injection in `on_golden_set_change.yml` (pass vars via `env:`, quote `"$VAR"`, pin all actions by commit SHA, declare minimal `permissions:` across all workflows). Remove `GEMINI_API_KEY` and untrusted `pip install -e` from PR-triggered code execution.
  2. Rebuild `deploy.yml` to run: pinned dependencies check + `pip-audit` + `npm audit` + `bandit`/`gitleaks` + backend pytest + Postgres Alembic dry-run/upgrade + Next.js lint/typecheck/build + Playwright E2E gate.
  3. Add dedicated non-root `USER` and multi-stage runtime hardening to both `Dockerfile` and `frontend/Dockerfile` (`output: "standalone"` in `next.config.mjs`); strip hardcoded dev passwords from compose host bindings & fallback code; require Redis ACL password; remove SQLite from `render.yaml` production definition.
  4. Generate hash-pinned Python lockfile (`uv pip compile` / `requirements.lock`).
- **Required Regression Tests:** `actionlint`, container non-root verification + `docker compose build`, `pip-audit` & `npm audit --audit-level=high` green in CI.

---

## Phase P2 — Scalability, Auth Lifecycle, API/UI Contracts & Negative Test Suite

### P2-01: Offload Regression/Evaluation Execution to Celery Workers & Eliminate Query Bottlenecks
- **Resolves:** Performance/scalability gaps in `SEC-20`, `H.73–77`, `F.55–56`
- **Affected Files:** `backend/app/api/v1/regressions.py`, `backend/app/worker.py`, `services/{regression_service,drift_service,report_service}.py`, `backend/app/models/*.py`
- **Dependencies:** `P1-02`, `P1-03`
- **Engineering Changes:**
  1. Convert `/regressions/run` and `/evaluate-suite` to async job dispatch (`HTTP 202 Accepted` + Celery task ID + polling status endpoint) with idempotency keys and dead-letter queue handling.
  2. Replace full-table 24h trace loads in `drift_service.py` and `worker.py` with SQL-side aggregations (`func.length`, `COUNT(*) FILTER`) and enforce unique window-metric dedup keys on `DriftEvent`. Fix `N+1` queries in `report_service.py` (`selectinload`/joins) and add pagination (`limit/offset`) across all list endpoints plus composite indexes.
  3. Fix `drift_detectors.py:36` deterministic PSI jitter seed and link `EvaluationRun` to `prompt_version_id` and `model_name`.
  4. Fix `/readyz` readiness probe checking DB + Redis connectivity cleanly.
- **Required Regression Tests:** Async `202` regression lifecycle E2E test; Celery worker duplicate-event idempotency test; `/readyz` `503` degradation test when DB/Redis unavailable; pagination limit enforcement test.

### P2-02: Fix Frontend/Backend Contracts, Auth Lifecycle Flows & Production UX Error States
- **Resolves:** `SEC-07` (`422` contract), `SEC-22`, `SEC-24` | **Checklist:** A.3–4, A.8–10, J.93, J.96–98
- **Affected Files:** `backend/app/api/v1/{auth.py,datasets.py}`, `backend/app/schemas/*.py`, `frontend/src/lib/api.ts`, `frontend/src/app/(app)/{dashboard,traces,prompts,evaluations,projects,onboarding}/page.tsx`, `frontend/src/components/layout/Header.tsx`
- **Dependencies:** `P1-01`, `P1-03`
- **Engineering Changes:**
  1. Unify `POST /datasets/{id}/import-jsonl` request format between frontend and FastAPI (`422` -> `200`), capping JSONL payload sizes and reporting per-line validation errors safely (`422`).
  2. Implement email verification, password reset token flow (hashed short-lived single-use tokens), registration anti-enumeration UX, login rate-limiting + lockout, and TOTP/WebAuthn MFA for `OWNER`/`ADMIN`/`is_superuser`.
  3. Remove all silent `.catch(() => [])` error swallowing across the 6 frontend files — display clear inline retry banners and `role="alert"` screen-reader notices; sanitize customer-facing errors with correlation IDs; add loading skeletons, double-submit guards (`saving`/`promoting`), confirmation dialog before `Revoke API Key`, explicit UTC/local timezone formatting, and `"—"` rendering when `p_value == null`.
- **Required Regression Tests:** Playwright negative/error tests (`500` backend outage renders Retry UI, never empty `"No traces"`; confirmation modal blocks accidental API key revocation; invalid JSONL displays line validation error; MFA/password reset lifecycle tests).

---

## Phase P3 — Operational Maturity, Compliance Trust Infrastructure & Legacy Decommissioning

### P3-01: Observability, Structured Logging, Alerting & SLOs
- **Checklist:** J.91–95
- **Dependencies:** `P1-02`, `P2-01`
- **Changes:** Add ASGI `X-Request-ID` / correlation-ID middleware propagating into structured JSON logs, Celery tasks, and error responses; export Prometheus/OTel metrics (HTTP latency/error rates, DB pool saturation, Celery queue depth, LLM cost/latency/429s); wire PagerDuty/Slack alerting (strictly allowlisted Slack domains + SSRF guard) and define initial SLOs.
- **Verification:** Synthetic 5xx & auth-spike tests verifying structured alert emission and correlation ID matching end-to-end.

### P3-02: Data Retention, Tenant Erasure, Legal/Trust Controls & Legacy Removal
- **Checklist:** D.40, F.59, J.99–100
- **Dependencies:** `P1-02`, `P2-02`
- **Changes:** Implement configurable trace/audit retention TTL & scheduled anonymization/purge jobs, full GDPR tenant/user data export and cascade deletion, customer API documentation portal, Terms/Privacy/DPA pages, STRIDE threat model, IR/key-rotation runbook, and retire dead legacy code (`monitoring/tracing/async_writer.py`, `monitoring/db/`, `app/client.py` duplicates) after confirming all tests target the unified backend.
- **Verification:** Automated retention expiry purge test, full tenant-erasure cascade test, and final Stage 3 independent penetration & readiness sign-off review.

---

## Stage 2 Verification Status Log (Branch `security/p0-hardening`)

This log tracks Stage 2 remediation verification against the Stage 1 findings in `docs/audit/SECURITY_AUDIT_REPORT.md` (`SEC-01` through `SEC-29`) without altering Stage 1 baseline documents.

| ID | Summary | Status | Key Files Modified / Created | Verification Notes |
| --- | --- | --- | --- | --- |
| `SEC-01` | Unauthenticated & cross-tenant `/prompts/diff` IDOR | `FIXED AND VERIFIED` | `backend/app/api/v1/prompts.py`, `backend/app/services/prompt_service.py` | Verified in `tests/test_security_isolation.py` (`401` unauth, `404` cross-tenant). |
| `SEC-02` | Cross-tenant prompt version hijack & publish | `FIXED AND VERIFIED` | `backend/app/services/prompt_service.py`, `backend/app/api/v1/prompts.py` | Ownership join (`Prompt.project_id == project_id`) + lock; `404` verified cross-tenant. |
| `SEC-03` | Zero-membership complete authorization bypass | `FIXED AND VERIFIED` | `backend/app/api/deps.py`, `backend/app/api/v1/projects.py` | Orphan user with `memberships == []` returns `403` across all endpoints. |
| `SEC-04` | Unauthenticated `demo@bank.com` fallback | `FIXED AND VERIFIED` | `backend/app/api/deps.py`, `backend/app/api/v1/projects.py` | Removed fallback completely; missing/invalid/revoked creds return `401`. |
| `SEC-05` | Hardcoded `SECRET_KEY`, weak JWT claims, `python-jose` CVEs | `FIXED AND VERIFIED` | `backend/app/core/config.py`, `backend/app/core/security.py`, `requirements.txt` | Replaced `python-jose`/`ecdsa` with `PyJWT[crypto]`; enforces `exp/iss/aud/iat/jti`; `SECRET_KEY_PREVIOUS` rotation & prod fail-closed validator tested. |
| `SEC-06` | CORS wildcard `"*"` with `allow_credentials=True` | `FIXED AND VERIFIED` | `backend/app/core/config.py`, `backend/app/main.py`, `render.yaml` | Explicit dev origins, restricted methods/headers, prod validator rejects `"*"`. |
| `SEC-07` | Cross-tenant dataset poisoning & broken `import-jsonl` (`text/plain`) | `FIXED AND VERIFIED` | `backend/app/api/v1/datasets.py`, `backend/app/services/dataset_service.py` | Supports `text/plain` + JSON, `404` cross-tenant, `422` malformed JSONL, `413` size cap; verified via Playwright `/traces` Save to Dataset & pytest. |
| `SEC-08` | Cross-tenant evaluation & regression gate exfiltration | `FIXED AND VERIFIED` | `backend/app/services/regression_service.py` | Verified ownership of prompt/dataset/evaluator & project rubric resolution; cross-tenant `404` verified. |
| `SEC-09` | Cross-tenant calibration sabotage & foreign annotation IDOR | `FIXED AND VERIFIED` | `backend/app/services/calibration_service.py`, `backend/app/api/v1/calibration.py` | Verified evaluator/trace/case ownership checks; cross-tenant `404` verified. |
| `SEC-10` | Unenforced RBAC roles (`OWNER`/`ADMIN`/`MEMBER`/`VIEWER`) | `FIXED AND VERIFIED` | `backend/app/api/deps.py`, all `backend/app/api/v1/*.py` | Explicit role matrix tested (`VIEWER` read-only, `MEMBER` dev writes only, `OWNER`/`ADMIN` key & prod publish). |
| `SEC-11` | Unscoped/unexpiring API keys + plain SHA-256 | `FIXED AND VERIFIED` | `backend/app/models/tenant.py`, `backend/app/core/security.py`, `backend/app/api/deps.py`, `backend/alembic/` | HMAC-SHA256 with `API_KEY_PEPPER`, default 90-day expiry, strict scopes (`traces:write`, `traces:read`, `ci:run`), no `db.commit()` in GET deps. |
| `SEC-12` | Vulnerable Next.js `14.2.15` & Python unpinned deps | `FIXED AND VERIFIED` | `frontend/package.json`, `frontend/package-lock.json`, `requirements.lock` | Upgraded to `next@16.5.0`, `react@19.3.1`, `eslint@9.39.5` (`npm audit` = `0 vulnerabilities`); generated universal `requirements.lock` with SHA-256 hashes. |
| `SEC-13` | `localStorage` JWT, missing route guard & `401` handling | `FIXED AND VERIFIED` | `frontend/src/lib/api.ts`, `frontend/src/proxy.ts`, `frontend/src/app/(auth)/*`, `frontend/src/components/{layout/Header.tsx,providers/ProjectContext.tsx}` | Migrated to `HttpOnly; SameSite=Lax` cookies (`veritas_session`, `veritas_refresh`), `X-CSRF-Token`, deduplicated `/auth/refresh`, `/auth/logout` `jti` revocation, Next 16 `proxy.ts` redirect to `/login`; verified by Playwright. |
| `SEC-14` | Plaintext `mintedRawKey` kept across close & project switch | `FIXED AND VERIFIED` | `frontend/src/app/(app)/projects/page.tsx` | Cleared on modal close, `Done`, and `handleSelectProject`; added key revoke confirmation modal; verified via Playwright. |
| `SEC-15` | Missing CSP, HSTS, framing & security headers | `FIXED AND VERIFIED` | `backend/app/main.py`, `frontend/src/proxy.ts`, `frontend/src/app/layout.tsx`, `frontend/next.config.mjs` | Nonce-based CSP (`script-src 'self' 'nonce-...' 'strict-dynamic'`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`, `TrustedHostMiddleware`, live header checks pass. |
| `SEC-16` | Incomplete PII/secret redaction & unredacted logs/errors | `FIXED AND VERIFIED` | `backend/app/core/redactor.py`, `sdk/python/veritas/{redactor.py,tracer.py,client.py}`, `sdk/typescript/src/index.ts`, `monitoring/utils/json_logger.py`, `monitoring/tracing/*` | Added email, `sk-ant-`, `sk-proj-`, `AIza`, `AKIA`, `gh*`, `xox*`, Bearer, JWT, Luhn-checked PAN, sensitive keys, recursion bound 32, and error scrubbing. |
| `SEC-17` | CI/CD shell injection, PR secret exposure & unpinned actions | `FIXED BUT NOT VERIFIED` | `.github/workflows/{deploy,on_prompt_change,on_golden_set_change,drift_scheduler}.yml` | Pinned GitHub Actions to 40-char commit SHAs, added minimal `permissions:`, eliminated PR secret exposure and `run:` `${{ ... }}` interpolation; not executed on remote GitHub Actions runners. |
| `SEC-18` | LLM judge prompt injection & unclamped scores | `FIXED AND VERIFIED` | `backend/app/evaluators/judge.py`, `monitoring/judge/scorer.py` | Random nonce XML delimiters, `system_instruction` separation, numeric clamping & `NaN`/`Inf` rejection verified. |
| `SEC-19` | Fail-open deterministic evaluator on empty output | `FIXED AND VERIFIED` | `backend/app/evaluators/deterministic.py`, `monitoring/judge/checks.py` | Returns `passed=False, score=0.0` on empty/whitespace output when criteria exist; verified in pytest. |
| `SEC-20` | Missing HTTP timeouts, body caps, rate limits & LLM quotas | `FIXED AND VERIFIED` | `backend/app/main.py`, `backend/app/core/rate_limit.py`, `backend/app/providers/gemini.py`, `backend/app/services/regression_service.py` | ASGI streaming/content-length `413` guard, Redis/in-memory sliding-window `429` limits, Gemini async timeout & circuit breaker, daily project LLM budget & case cap. |
| `SEC-21` | CSV formula injection & `Content-Disposition` escaping | `FIXED AND VERIFIED` | `backend/app/services/report_service.py`, `backend/app/api/v1/reports.py` | Neutralizes `= + - @ \t \r` cells and sanitizes filename slugs; verified in pytest. |
| `SEC-22` | Duplicate account enumeration & silent frontend `.catch(() => [])` | `FIXED AND VERIFIED` | `backend/app/api/v1/auth.py`, `frontend/src/app/(app)/{dashboard,evaluations,traces,prompts,projects}/page.tsx` | Uniform registration conflict message, Retry `role="alert"` banners (`Promise.allSettled`), and `"—"` rendering when `p_value == null`. *(Email verification, password reset & MFA deferred to Stage 3 P2-02.)* |
| `SEC-23` | Hardcoded Compose/legacy creds, root Dockerfiles, Render SQLite, missing backend Alembic | `FIXED AND VERIFIED` *(Alembic/PG restore)* / `BLOCKED` *(Docker daemon)* | `backend/alembic/`, `Makefile`, `Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `render.yaml`, `monitoring/drift/*`, `dashboard/streamlit_app/queries.py`, `README.md` | Canonical `backend/alembic` `0001`–`0003` verified via SQLite round-trip + Postgres `upgrade head` + `alembic check` (`0` diff), plus `pg_dump`/`pg_restore`. Local Docker daemon not running (`DOCKER_RUNNING=no`). |
| `SEC-24` | Weak password policy, session TTL, logout revocation, refresh rotation, MFA & recovery | `FIXED AND VERIFIED` *(API/TOTP)* | `backend/app/schemas/tenant.py`, `backend/app/models/tenant.py`, `backend/app/core/totp.py`, `backend/app/api/v1/auth.py`, `backend/app/api/deps.py` | Enforces 12–72 char passwords, 30-min access TTL, `RevokedToken` `jti` denylist, refresh reuse detection (`token_valid_after`), TOTP MFA, email verification, and password reset. |
| `SEC-25` | Unbounded string/list inputs & `extra="allow"` schemas | `FIXED AND VERIFIED` | `backend/app/schemas/{tenant,trace,prompt,dataset,regression,drift}.py` | Added `ConfigDict(extra="forbid")`, `Literal` enums, bounded lengths/numbers, `https://` `ci_run_url` validator. |
| `SEC-26` | Audit chain `default=str` bug, non-atomic commits, sequence race & Postgres RLS | `FIXED AND VERIFIED` | `backend/app/services/audit_service.py`, `backend/app/core/rls.py`, `backend/alembic/versions/0003_auth_lifecycle_and_rls.py` | Atomic `commit=False` writes, `SELECT ... FOR UPDATE` row lock, and `FORCE ROW LEVEL SECURITY` verified under `veritas_app` (`NOBYPASSRLS`) with pooled connection reuse. |
| `SEC-27` | SDK cleartext HTTP, 3xx credential redirects & unimplemented retries/flush | `FIXED AND VERIFIED` | `sdk/python/veritas/client.py`, `sdk/typescript/src/index.ts` | Rejects non-loopback `http://`, blocks 3xx redirects, fixes Python `queue.join()` flush & TS SDK backoff retries. |
| `SEC-28` | Legacy `SLACK_WEBHOOK_URL` cron, Swagger/OpenAPI exposure, static `/health` | `FIXED AND VERIFIED` | `backend/app/main.py`, `.github/workflows/drift_scheduler.yml`, `ci/veritas_audit.py` | `/docs`, `/redoc`, `/openapi.json` disabled outside `development`; `/health` minimal + `/readyz` SQL check; `drift_scheduler.yml` uses `backend.app.worker`; `--project-slug` required on `veritas_audit.py`. |
| `SEC-29` | Unseeded PSI randomness, ignored `--rubric` flag | `FIXED AND VERIFIED` | `backend/app/statistics/drift_detectors.py`, `ci/veritas_ci.py` | Seeded `np.random.default_rng(seed=42)` and YAML rubric loader in `ci/veritas_ci.py`. |

### Remaining Stage 3 (`P2` / `P3`) & Environmental Items (`OPEN` / `PARTIAL`)
- **Partially Implemented (Backend API Ready, Frontend/Delivery Open):** Email verification, single-use hashed password reset tokens, and TOTP MFA are implemented and tested in `backend/app/api/v1/auth.py` (`SEC-24`), but transactional SMTP/email dispatch and self-serve frontend UI screens for MFA enrollment and password reset remain unimplemented.
- **Database & Continuity (`P1-02`, `P3-02`):** PostgreSQL `FORCE ROW LEVEL SECURITY` (`0003` + `0004` + worker `SECURITY DEFINER` enumerator) is implemented and verified under `veritas_app` (`NOBYPASSRLS`); automated encrypted PITR restore drills, PostgreSQL compose role provisioning by default, and full GDPR tenant-erasure cascade remain open.
- **Async Worker & Optimization (`P2-01`):** Async `HTTP 202` Celery dispatch for large regression suites (`POST /regressions/run`, `/evaluate-suite`), SQL-side drift aggregations replacing Python 24h scans, and legacy `monitoring/` module retirement remain open.
- **Observability & Incident Response (`P3-01`):** Centralized OpenTelemetry/Prometheus telemetry export and PagerDuty/allowlisted-Slack alerting remain open.
- **Environmental Verification Gates:** Docker daemon runtime build/startup (`SEC-23`) and remote GitHub Actions runner execution (`SEC-17`) require Docker Desktop and GitHub runner access.
