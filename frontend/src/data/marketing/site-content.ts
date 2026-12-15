import type { Metadata } from "next";
import { GITHUB_REPO_URL, buildCanonical } from "@/lib/site";

export interface NavItem {
  label: string;
  href: string;
  description: string;
  tag?: string;
}

export const PRODUCT_NAV_ITEMS: NavItem[] = [
  {
    label: "Platform Overview",
    href: "/product",
    description: "End-to-end architecture connecting telemetry, prompts, datasets, and CI gates.",
    tag: "SYSTEM",
  },
  {
    label: "Observability & Redaction",
    href: "/product/observability",
    description: "Split-pane trace waterfalls, latency spans, and pre-egress PII masking.",
    tag: "01",
  },
  {
    label: "Prompt Management",
    href: "/product/prompt-management",
    description: "Immutable SHA-256 prompt revisions, unified/split diffs, and RBAC publishing.",
    tag: "02",
  },
  {
    label: "Evaluations & Judges",
    href: "/product/evaluations",
    description: "Deterministic assertions alongside nonce-isolated clamped LLM judges.",
    tag: "03",
  },
  {
    label: "Golden Datasets",
    href: "/product/datasets",
    description: "Versioned JSONL benchmark corpora seeded directly from failing production traces.",
    tag: "04",
  },
  {
    label: "CI Quality Gates",
    href: "/product/ci-quality-gates",
    description: "Paired Wilcoxon signed-rank and Cliff's Delta checks that block unsafe merges.",
    tag: "05",
  },
];

export const SOLUTIONS_NAV_ITEMS: NavItem[] = [
  {
    label: "All Solutions",
    href: "/solutions",
    description: "Match VERITAS capabilities to your engineering maturity and risk profile.",
    tag: "MATRIX",
  },
  {
    label: "AI Engineering",
    href: "/solutions/ai-engineering",
    description: "Ship prompt updates faster with local trace debugging and instant regression diffs.",
    tag: "APP",
  },
  {
    label: "ML Platforms",
    href: "/solutions/ml-platforms",
    description: "Standardize scoped API keys, YAML thresholds, and self-hosted telemetry pipelines.",
    tag: "INFRA",
  },
  {
    label: "Enterprise & SR 11-7",
    href: "/solutions/enterprise",
    description: "Multi-tenant Postgres RLS, hash-chained audit logs, and model risk dossiers.",
    tag: "RISK",
  },
];

export const HEADER_DIRECT_LINKS = [
  { label: "Pricing", href: "/pricing" },
  { label: "Security", href: "/security" },
  { label: "Docs", href: "/docs" },
  { label: "Resources", href: "/resources" },
] as const;

export const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Platform Overview", href: "/product" },
      { label: "Observability & Redaction", href: "/product/observability" },
      { label: "Prompt Management", href: "/product/prompt-management" },
      { label: "Evaluations & Judges", href: "/product/evaluations" },
      { label: "Golden Datasets", href: "/product/datasets" },
      { label: "CI Quality Gates", href: "/product/ci-quality-gates" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "Solutions Overview", href: "/solutions" },
      { label: "AI Engineering", href: "/solutions/ai-engineering" },
      { label: "ML Platforms", href: "/solutions/ml-platforms" },
      { label: "Enterprise & SR 11-7", href: "/solutions/enterprise" },
      { label: "Deployment & Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Trust & Developers",
    links: [
      { label: "Security Architecture", href: "/security" },
      { label: "Developer Docs", href: "/docs" },
      { label: "Engineering Resources", href: "/resources" },
      {
        label: "SR 11-7 Control Mapping",
        href: `${GITHUB_REPO_URL}/blob/main/docs/compliance/SR11_7_Mapping.md`,
        external: true,
      },
      {
        label: "GitHub Repository (MIT)",
        href: GITHUB_REPO_URL,
        external: true,
      },
    ],
  },
  {
    title: "Access",
    links: [
      { label: "Create Free Workspace", href: "/register" },
      { label: "Sign In to Console", href: "/login" },
      { label: "Book Architecture Demo", href: "/contact?topic=architecture-demo" },
      { label: "Enterprise Inquiry", href: "/contact?topic=enterprise-quote" },
    ],
  },
] as const;

export interface ProductScreenSpec {
  id: string;
  label: string;
  eyebrow: string;
  title: string;
  caption: string;
  src: string;
  darkSrc?: string;
  width: number;
  height: number;
  routeHref: string;
  highlights: string[];
}

export const PRODUCT_SCREENS: ProductScreenSpec[] = [
  {
    id: "dashboard",
    label: "Telemetry Overview",
    eyebrow: "CONSOLE / OVERVIEW",
    title: "Unified telemetry, spend, alerts, and latest CI gate posture",
    caption:
      "Track request volume, latency percentiles, tokenized spend from config/model_pricing.yaml, active triage alerts, and latest PR gate outcome in one view.",
    src: "/images/product/dashboard-light.png",
    darkSrc: "/images/product/dashboard-dark.png",
    width: 1280,
    height: 1171,
    routeHref: "/product/observability",
    highlights: [
      "Switchable Latency, Volume, Spend, and Error metrics",
      "Real-time CI BLOCK/PASS gate visibility",
      "Triage queue for high-latency and policy-flagged traces",
    ],
  },
  {
    id: "traces",
    label: "Trace Waterfall",
    eyebrow: "CONSOLE / TRACES",
    title: "Split-pane span inspection with pre-egress PII redaction",
    caption:
      "Every SDK capture strips SSNs, emails, Bearer tokens, JWTs, and Luhn-validated cards locally before HTTPS transit—turning raw secrets into verifiable placeholders.",
    src: "/images/product/traces.png",
    width: 1280,
    height: 933,
    routeHref: "/product/observability",
    highlights: [
      "Nested execution spans with millisecond attribution",
      "[REDACTED_SSN] masking applied inside client SDK prior to upload",
      "One-click conversion from failing trace to golden dataset case",
    ],
  },
  {
    id: "prompts",
    label: "Prompt Diffs",
    eyebrow: "CONSOLE / PROMPTS",
    title: "Immutable revision registry with Unified & Split semantic diffs",
    caption:
      "Compare candidate drafts against published baselines line-by-line, inspect author provenance, and gate production promotion strictly to OWNER and ADMIN roles.",
    src: "/images/product/prompts.png",
    width: 1280,
    height: 972,
    routeHref: "/product/prompt-management",
    highlights: [
      "Side-by-side Split and Unified semantic line diff views",
      "Published versions remain immutable once active in production",
      "Server-enforced OWNER/ADMIN role check before promotion",
    ],
  },
  {
    id: "runner",
    label: "Evaluation Runner",
    eyebrow: "CONSOLE / EVALUATIONS",
    title: "Deterministic assertions paired with nonce-isolated LLM judges",
    caption:
      "Combine fast deterministic checks (must_mention, must_not) with Gemini or deterministic Simulated evaluators wrapped in random-nonce boundary tags.",
    src: "/images/product/evaluations-runner.png",
    width: 1280,
    height: 720,
    routeHref: "/product/evaluations",
    highlights: [
      "Clamped [0, 1] scoring rejects malformed or injected judge outputs",
      "Zero tool permissions granted to evaluator contexts",
      "Per-case pass/fail inspection across CASE-01..CASE-05",
    ],
  },
  {
    id: "regressions",
    label: "Wilcoxon Gates",
    eyebrow: "CONSOLE / REGRESSION GATE",
    title: "Paired Wilcoxon p-value & Cliff's Delta block unsafe rollouts",
    caption:
      "Go beyond brittle score averages. VERITAS tests paired candidate vs. baseline runs for statistically significant regressions and severity violations.",
    src: "/images/product/evaluations-regressions.png",
    width: 1280,
    height: 720,
    routeHref: "/product/ci-quality-gates",
    highlights: [
      "Automated p-value = 0.0380 & Cliff's δ = 0.42 statistical computation",
      "Blocks exit code 1 on blocking failure or >= 3 major failures",
      "Explicit low-N power warnings when sample counts < 10",
    ],
  },
  {
    id: "datasets",
    label: "Golden Datasets",
    eyebrow: "CONSOLE / DATASETS",
    title: "Severity-tiered JSONL test corpora with explicit pass criteria",
    caption:
      "Organize must_mention clauses and forbidden terms into blocking, major, and minor test cases versioned cleanly alongside code and prompts.",
    src: "/images/product/evaluations-datasets.png",
    width: 1280,
    height: 720,
    routeHref: "/product/datasets",
    highlights: [
      "Versioned corpora (e.g. v0001) supporting bulk JSONL import",
      "Blocking, major, and minor severity tiers drive CI policies",
      "Ties directly to SR 11-7 outcomes-analysis evidence rules",
    ],
  },
];

export const LIFECYCLE_STAGES = [
  {
    step: "01",
    title: "Ingest & Redact",
    summary:
      "Client SDKs strip sensitive tokens locally via Luhn checks and secret regexes before any bytes cross the network.",
    contract: "sdk/python/veritas/redactor.py · sdk/typescript/src/index.ts",
    detail:
      "Detects SSNs, Luhn-valid payment cards, emails, JWTs, Bearer headers, and vai_live_/sk- keys prior to enqueueing traces over TLS with no-redirect enforcement.",
    href: "/product/observability",
  },
  {
    step: "02",
    title: "Trace & Span",
    summary:
      "Capture structured trace trees, nested tool/retrieval spans, latency histograms, and tokenized cost metrics.",
    contract: "POST /api/v1/traces/ingest · config/model_pricing.yaml",
    detail:
      "Computes cost attribution across configured Gemini, GPT, and Claude identifiers while storing raw latency spans inside tenant-scoped PostgreSQL tables.",
    href: "/product/observability",
  },
  {
    step: "03",
    title: "Version & Diff",
    summary:
      "Track immutable prompt revisions, compare line-by-line semantic edits, and restrict publishing to authorized roles.",
    contract: "POST /api/v1/prompts/diff · OWNER/ADMIN publish guard",
    detail:
      "Every published prompt draft receives content verification and project ownership validation so Tenant A can never diff or hijack Tenant B revisions.",
    href: "/product/prompt-management",
  },
  {
    step: "04",
    title: "Evaluate & Gate",
    summary:
      "Benchmark candidate prompts with assertions and nonce-isolated judges, then enforce paired Wilcoxon & Cliff's δ gates.",
    contract: "ci/veritas_ci.py · backend/app/statistics/wilcoxon.py",
    detail:
      "Halts merge pipelines with exit code 1 when blocking cases fail or 3+ major cases regress; flags statistically significant mean drops when p < 0.05.",
    href: "/product/ci-quality-gates",
  },
  {
    step: "05",
    title: "Govern & Audit",
    summary:
      "Persist SHA-256 hash-chained audit logs protected by PostgreSQL FORCE ROW LEVEL SECURITY and export SR 11-7 dossiers.",
    contract: "FORCE ROW LEVEL SECURITY · docs/compliance/SR11_7_Mapping.md",
    detail:
      "Enforces NOBYPASSRLS database role isolation on tenant tables, records tamper-evident hash links, and generates formula-safe CSV / JSON risk packages.",
    href: "/security",
  },
] as const;

export const HOMEPAGE_FAQS = [
  {
    question: "Which LLM models and judge evaluators does VERITAS AI support today?",
    answer:
      "For trace ingestion and cost calculation (config/model_pricing.yaml), VERITAS tracks tokens and spend for gemini-2.5-flash, gemini-1.5-pro, gpt-4o, gpt-3.5-turbo, claude-3-5-sonnet, claude-3-haiku, and custom model names. For automated runtime evaluation and LLM-as-judge scoring inside backend/app/providers/, VERITAS ships built-in GeminiProvider (gemini-2.5-flash) and deterministic SimulatedProvider execution adapters—no external OpenAI or Anthropic judge API key is required or bundled.",
  },
  {
    question: "How does VERITAS avoid blocking application latency in production?",
    answer:
      "The Python SDK queues redacted payloads onto a bounded background worker thread (Queue maxsize=10,000) and the TypeScript SDK dispatches non-blocking background fetches with exponential backoff and clean flush() hooks. If a remote collector is unavailable, telemetry buffers drop cleanly rather than crashing or stalling user inference.",
  },
  {
    question: "What statistical logic decides whether a CI release is blocked?",
    answer:
      "In ci/veritas_ci.py and backend/app/statistics/wilcoxon.py, VERITAS executes paired comparisons across baseline and candidate runs on your golden JSONL dataset. A run returns BLOCK (exit code 1) if any blocking-severity test case newly fails or 3+ major cases newly fail. It surfaces ALLOW WITH WARNING when the two-sided paired Wilcoxon p-value falls below 0.05 with negative mean delta, and also reports Cliff's Delta effect size and low-N sample power warnings when N < 10.",
  },
  {
    question: "How does multi-tenant database isolation work?",
    answer:
      "Authorization is fail-closed at both FastAPI dependency guards and PostgreSQL storage. In migration 0003_auth_lifecycle_and_rls, VERITAS enables FORCE ROW LEVEL SECURITY with USING and WITH CHECK policies across projects and tenant tables under a restricted NOBYPASSRLS database role (veritas_app), using transaction-local SET LOCAL scoping verified over pooled connections.",
  },
  {
    question: "Is VERITAS AI open source or commercial SaaS?",
    answer:
      "VERITAS AI is open-source under the MIT license and includes Docker Compose, Render, and Vercel deployment configurations for self-hosting with zero license fees. Organizations needing dedicated VPC setup assistance, SR 11-7 governance onboarding, or commercial support agreements can request a custom quote via /contact.",
  },
  {
    question: "Does VERITAS claim SOC 2, ISO 27001, or HIPAA compliance?",
    answer:
      "No. VERITAS AI does not hold SOC 2 Type II, ISO 27001, or HIPAA certifications. We document all verified Stage 2 application/database security controls alongside Federal Reserve SR 11-7 / OCC 2011-12 control mapping, and transparently disclose which operational modules (such as dedicated frontend UI views for MFA enrollment, calibration, and audit viewing) are currently API-only or scheduled for Stage 3.",
  },
] as const;

export function createMarketingMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const canonical = buildCanonical(path);
  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "VERITAS AI",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}
