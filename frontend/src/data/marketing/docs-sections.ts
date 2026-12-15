export interface DocSection {
  id: string;
  kicker: string;
  title: string;
  summary: string;
  paragraphs: string[];
  codeTitle?: string;
  codeLanguage?: string;
  code?: string;
  bullets?: string[];
}

export const DOC_SECTIONS: DocSection[] = [
  {
    id: "overview",
    kicker: "01 · ARCHITECTURE",
    title: "System overview & component boundaries",
    summary:
      "VERITAS AI runs as a cleanly decoupled multi-tenant backend (FastAPI + PostgreSQL 15 w/ RLS + Redis/Celery workers), Next.js 16 console/marketing web tier, and lightweight Python/TypeScript SDKs.",
    paragraphs: [
      "All workspace telemetry ingestion authenticates via scoped, expiring HMAC-peppered API keys sent in the X-API-Key header. Interactive browser sessions use HttpOnly SameSite=Lax JWT cookies paired with CSRF verification and refresh-token reuse detection.",
      "Every SQL query executes under PostgreSQL FORCE ROW LEVEL SECURITY using the restricted NOBYPASSRLS application role (veritas_app) and per-transaction SET LOCAL tenant scoping.",
    ],
    bullets: [
      "Backend: FastAPI, SQLAlchemy, Alembic, PyJWT, Google GenAI SDK, SciPy (Wilcoxon / KS / PSI)",
      "Frontend: Next.js 16 App Router, React 19, Tailwind CSS, nonce-based CSP proxy.ts",
      "SDKs: Python veritas-ai (zero dependencies) & Node.js/TypeScript @veritas-ai/sdk",
    ],
  },
  {
    id: "quickstart",
    kicker: "02 · 5-MINUTE QUICKSTART",
    title: "Mint a scoped key & emit your first trace",
    summary:
      "Create an account at /register, provision a project under /projects, mint a traces:write scoped API key, and stream your first redacted trace.",
    paragraphs: [
      "API keys use the vai_live_ prefix and are shown strictly once at creation time. Store keys in a secret manager or CI environment variables—never hardcode keys in client bundles.",
    ],
    codeTitle: "HTTP trace ingest smoke request",
    codeLanguage: "bash",
    code: `curl -X POST "http://localhost:8000/api/v1/traces/ingest" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: vai_live_your_scoped_key" \\
  -d '{
    "feature_name": "support-triage",
    "model_name": "gemini-2.5-flash",
    "input_payload": {"customer_ssn": "[REDACTED_SSN]", "tier": "enterprise"},
    "output_text": "Verified enterprise tier refund eligibility under Section 4.1.",
    "input_tokens": 520,
    "output_tokens": 118,
    "latency_ms": 340,
    "status": "SUCCESS"
  }'`,
  },
  {
    id: "python-sdk",
    kicker: "03 · PYTHON SDK",
    title: "Instrumenting Python services with veritas-ai",
    summary:
      "Located in sdk/python/, the Python client builds directly on the Python standard library (zero external dependencies) with buffered background batching and strict pre-egress scrubbing.",
    paragraphs: [
      "Non-loopback HTTPS enforcement and _NoRedirectHandler prevent leaking X-API-Key headers over unencrypted HTTP or open 3xx redirects. On shutdown, call client.flush() or client.close() cleanly.",
    ],
    codeTitle: "Context manager & decorator patterns",
    codeLanguage: "python",
    code: `from veritas import Veritas

client = Veritas(
    api_key="vai_live_your_scoped_key",
    base_url="http://localhost:8000/api/v1",
    timeout=5.0,
    max_retries=3,
)

# 1. Context manager with nested spans
with client.trace("underwriting-memo", model_name="gemini-2.5-flash") as trace:
    trace.log_input({"borrowing_entity": "Northstar Logistics"})
    with trace.span("ratio_parser", span_type="tool") as span:
        span.log_output({"dscr": 1.41, "leverage": 2.8})
    trace.log_output("Recommended approval subject to DSCR >= 1.25x covenant.")
    trace.log_tokens(input_tokens=910, output_tokens=210)

# 2. Or decorate a helper cleanly
@client.traced(feature_name="policy-classifier", model_name="gemini-2.5-flash")
def classify_ticket(text: str) -> str:
    return "billing"

client.close()`,
  },
  {
    id: "typescript-sdk",
    kicker: "04 · TYPESCRIPT SDK",
    title: "Instrumenting Node.js & edge workloads with @veritas-ai/sdk",
    summary:
      "Located in sdk/typescript/, the Node/TypeScript SDK exposes Veritas.trace(), sendTrace(), flush(), and standalone redactSensitiveData() helpers.",
    paragraphs: [
      "fetch calls pass redirect: 'error' alongside AbortSignal.timeout(...) so accidental redirect hops or hung collectors never leak credentials or stall request handlers.",
    ],
    codeTitle: "Async trace() wrapper & explicit flush()",
    codeLanguage: "typescript",
    code: `import { Veritas } from "@veritas-ai/sdk";

const veritas = new Veritas({
  apiKey: process.env.VERITAS_API_KEY!,
  baseUrl: "http://localhost:8000/api/v1",
  timeoutMs: 5000,
  maxRetries: 3,
});

export async function summarizeCase(caseText: string) {
  return veritas.trace("case-summarizer", async ({ logInput, logOutput, logTokens }) => {
    logInput({ rawCase: caseText });
    const summary = await runInference(caseText);
    logOutput(summary);
    logTokens(410, 96);
    return summary;
  });
}`,
  },
  {
    id: "thresholds-pricing",
    kicker: "05 · YAML CONFIGURATION",
    title: "Thresholds, drift alerts, and model ingestion pricing",
    summary:
      "Statistical acceptance criteria and cost calculation rates live in declarative repository config files (config/thresholds.yaml and config/model_pricing.yaml).",
    paragraphs: [
      "While runtime LLM-as-judge evaluation executes through configured GeminiProvider or deterministic SimulatedProvider adapters, trace ingestion maps spend across any logged model listed in config/model_pricing.yaml.",
    ],
    codeTitle: "config/thresholds.yaml & config/model_pricing.yaml",
    codeLanguage: "yaml",
    code: `# config/thresholds.yaml
factual_accuracy:
  min_kappa: 0.70
policy_compliance:
  min_kappa: 0.80
drift_thresholds:
  psi_warning: 0.10
  psi_critical: 0.25
  output_length_ks_p_value: 0.05
  refusal_rate_z_p_value: 0.05
rate_limits:
  max_llm_calls_per_run: 50`,
  },
  {
    id: "ci-gates",
    kicker: "06 · CI REGRESSION CLI",
    title: "Enforcing automated pull-request gates",
    summary:
      "Run ci/veritas_ci.py in GitHub Actions or local release pipelines to benchmark candidate prompts against versioned JSONL golden datasets before promotion.",
    paragraphs: [
      "Exit code 1 blocks merge whenever >= 1 blocking-severity case regresses or >= 3 major cases newly fail. Statistically significant mean regressions (two-sided Wilcoxon p < 0.05 with negative mean delta) surface an explicit ALLOW WITH WARNING signal.",
    ],
    codeTitle: "Running ci/veritas_ci.py",
    codeLanguage: "bash",
    code: `PYTHONPATH=. python ci/veritas_ci.py \\
  --baseline app/feature/prompts/credit_memo_v1.yaml \\
  --candidate app/feature/prompts/credit_memo_v2.yaml \\
  --dataset monitoring/golden_set/data/v0001_credit_memo.jsonl`,
  },
  {
    id: "self-hosting",
    kicker: "07 · SELF-HOSTING",
    title: "Docker Compose, Render & Vercel deployment",
    summary:
      "VERITAS ships production container definitions, Alembic schema migrations, and managed PaaS manifests out of the box.",
    paragraphs: [
      "PostgreSQL 15+, Redis 7+, strong SECRET_KEY / API_KEY_PEPPER secrets (>= 32 bytes), explicit CORS_ORIGINS, and TRUSTED_HOSTS are strictly validated at backend startup when ENVIRONMENT != development.",
    ],
    codeTitle: "Local full-stack container topology",
    codeLanguage: "bash",
    code: `# 1. Start PostgreSQL, Redis, FastAPI, Celery Worker & Next.js Frontend
docker compose up --build -d

# 2. Apply schema & PostgreSQL Row-Level Security migrations
docker compose exec backend alembic -c backend/alembic.ini upgrade head

# 3. Verify readiness
curl -sSf http://localhost:8000/health`,
  },
];
