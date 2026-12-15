export interface CodeTabItem {
  id: string;
  label: string;
  filename: string;
  language: string;
  code: string;
  note?: string;
}

export const SDK_HOMEPAGE_TABS: CodeTabItem[] = [
  {
    id: "python",
    label: "Python SDK",
    filename: "sdk/python/veritas/client.py",
    language: "python",
    note: "Zero third-party dependencies · Pre-egress Luhn + secret redaction",
    code: `from veritas import Veritas

client = Veritas(
    api_key="vai_live_your_scoped_key",
    base_url="https://api.your-domain.com/api/v1",
)

with client.trace("credit-memo-summary", model_name="gemini-2.5-flash") as trace:
    payload = {"customer_ssn": "123-45-6789", "tier": "enterprise"}
    trace.log_input(payload)  # Redacted locally -> [REDACTED_SSN]

    with trace.span("policy_lookup", span_type="retrieval") as span:
        span.log_output({"grounded_chunks": 4, "covenant": "DSCR >= 1.25x"})

    response = generate_credit_memo(payload)
    trace.log_output(response)
    trace.log_tokens(input_tokens=620, output_tokens=195)

client.flush()  # Drains background queue cleanly before exit`,
  },
  {
    id: "typescript",
    label: "TypeScript SDK",
    filename: "sdk/typescript/src/index.ts",
    language: "typescript",
    note: "Native fetch + AbortSignal timeout · Blocks insecure 3xx redirects",
    code: `import { Veritas } from "@veritas-ai/sdk";

const veritas = new Veritas({
  apiKey: process.env.VERITAS_API_KEY!,
  baseUrl: "https://api.your-domain.com/api/v1",
  timeoutMs: 5000,
  maxRetries: 3,
});

const result = await veritas.trace("billing-assistant", async (logger) => {
  logger.logInput({ email: "analyst@acme.com", account: "ENT-402" });
  const reply = await callModel();
  logger.logOutput(reply);
  logger.logTokens(480, 130);
  return reply;
});

await veritas.flush();`,
  },
  {
    id: "ci-gate",
    label: "CI Regression Gate",
    filename: ".github/workflows/on_prompt_change.yml",
    language: "yaml",
    note: "Blocks PR merge (exit 1) on blocking failure or >= 3 major regressions",
    code: `- name: Execute regression engine & Wilcoxon statistical gate
  env:
    DEFAULT_PROVIDER: simulated
    ENVIRONMENT: development
  run: |
    PYTHONPATH=. python ci/veritas_ci.py \\
      --baseline /tmp/baseline_prompt.yaml \\
      --candidate app/feature/prompts/credit_memo_v1.yaml \\
      --dataset monitoring/golden_set/data/v0001_credit_memo.jsonl

# Output summary:
# Wilcoxon Signed-Rank p-val:  0.0380
# Cliff's Delta Effect Size:   0.42
# Newly Failing (Blocking):    1
# [BLOCKED] Exit Code 1 — Prevented rollout before production deploy`,
  },
];

export const TRACE_INGEST_SNIPPET = `curl -X POST "http://localhost:8000/api/v1/traces/ingest" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: vai_live_your_scoped_key" \\
  -d '{
    "feature_name": "credit-memo-underwriting",
    "model_name": "gemini-2.5-flash",
    "input_payload": {"applicant": "[REDACTED_SSN]", "dscr": 1.38},
    "output_text": "Debt service coverage covenant 1.38x exceeds 1.25x floor.",
    "input_tokens": 840,
    "output_tokens": 162,
    "latency_ms": 412,
    "status": "SUCCESS",
    "spans": [
      {"name": "covenant_check", "span_type": "guardrail", "latency_ms": 28}
    ]
  }'`;
