import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Platform Overview — End-to-End LLM Risk Architecture",
  description:
    "Explore VERITAS AI subsystems: client-side redaction SDKs, split-pane trace waterfalls, immutable prompt diffs, nonce-isolated evaluators, and Wilcoxon CI gates.",
  path: "/product",
});

const PILLARS = [
  {
    index: "01",
    title: "Observability & Pre-Egress Redaction",
    href: "/product/observability",
    summary:
      "Capture nested execution spans, token spend mapped via config/model_pricing.yaml, and scrubbed inputs before sensitive payloads cross the network.",
    bullets: [
      "Client-side SSN, Luhn card, email, JWT, Bearer & API key masking",
      "Split-pane trace waterfall & triage queue for anomalous latencies",
      "Non-blocking background batching in Python (stdlib) and TypeScript",
    ],
    img: {
      src: "/images/product/traces.png",
      alt: "VERITAS trace inspector with span waterfall and redacted SSN input",
      width: 1280,
      height: 933,
      label: "PRODUCT / OBSERVABILITY",
    },
  },
  {
    index: "02",
    title: "Immutable Prompt Registry & Diffs",
    href: "/product/prompt-management",
    summary:
      "Eliminate undocumented production edits. Inspect Unified or Side-by-Side Split line diffs and restrict live promotion strictly to OWNER and ADMIN roles.",
    bullets: [
      "Tenant-verified POST /api/v1/prompts/diff comparisons",
      "Immutable published snapshots prevent silent mutation under traffic",
      "SHA-256 revision provenance linked cleanly to evaluation runs",
    ],
    img: {
      src: "/images/product/prompts.png",
      alt: "VERITAS prompt management registry displaying version diff",
      width: 1280,
      height: 972,
      label: "PRODUCT / PROMPT MANAGEMENT",
    },
  },
  {
    index: "03",
    title: "Evaluations, Judges & Golden Corpora",
    href: "/product/evaluations",
    summary:
      "Pair fail-closed deterministic assertions with GeminiProvider or SimulatedProvider judges hardened via cryptographic nonce envelopes and [0, 1] score clamping.",
    bullets: [
      "Zero tool permissions inside evaluator execution context",
      "Severity-tiered JSONL datasets (blocking, major, minor) under /product/datasets",
      "Human calibration Cohen's kappa thresholds configured in config/thresholds.yaml",
    ],
    img: {
      src: "/images/product/evaluations-runner.png",
      alt: "VERITAS evaluation runner showing CASE-01 through CASE-05 verdicts",
      width: 1280,
      height: 720,
      label: "PRODUCT / EVALUATIONS",
    },
  },
  {
    index: "04",
    title: "Statistical CI Quality Gates",
    href: "/product/ci-quality-gates",
    summary:
      "Execute ci/veritas_ci.py inside GitHub Actions to run paired Wilcoxon signed-rank tests and Cliff's Delta effect-size checks before merge.",
    bullets: [
      "Blocks exit code 1 on blocking failure or >= 3 major regressions",
      "Warns cleanly on statistically significant mean score drops (p < 0.05)",
      "Surfaces automatic low-N statistical power notices when N < 10",
    ],
    img: {
      src: "/images/product/evaluations-regressions.png",
      alt: "VERITAS regression gate blocking deployment with Wilcoxon p=0.0380 and Cliff's delta",
      width: 1280,
      height: 720,
      label: "PRODUCT / CI QUALITY GATES",
    },
  },
];

export default function ProductOverviewPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb items={[{ label: "Product" }]} />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                SYSTEM ARCHITECTURE
              </p>
              <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.05] tracking-[-0.025em] text-ink">
                One metrology backbone for prompts, traces, datasets, and{" "}
                <em className="italic text-accent">release proof.</em>
              </h1>
              <p className="text-base text-ink-secondary leading-relaxed max-w-2xl">
                Every subsystem in VERITAS shares strict tenant boundaries,
                HMAC-peppered scoped keys, PostgreSQL Row-Level Security, and
                reproducible evaluation records.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/register" className="btn-primary text-xs sm:text-sm px-5 py-2.5">
                  <span>Create Workspace</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/docs" className="btn-secondary text-xs sm:text-sm px-5 py-2.5">
                  Read SDK &amp; API Reference
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 border border-line-strong bg-surface rounded-[4px] p-5 space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
                Five Dedicated Modules
              </p>
              <div className="divide-y divide-line">
                {[
                  { label: "01. Observability & Redaction", href: "/product/observability" },
                  { label: "02. Prompt Management", href: "/product/prompt-management" },
                  { label: "03. Evaluations & Judges", href: "/product/evaluations" },
                  { label: "04. Golden Datasets", href: "/product/datasets" },
                  { label: "05. CI Quality Gates", href: "/product/ci-quality-gates" },
                ].map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="py-2.5 flex items-center justify-between text-sm text-ink hover:text-accent transition-colors"
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Flow Diagram Band */}
      <EditorialSection tone="inkwell">
        <SectionHeader
          kicker="DATA FLOW TOPOLOGY"
          title="Zero raw secrets in transit. Zero bypassed tenant filters."
          description="Follow a single inference lifecycle across your application, VERITAS API gateway, isolated database storage, and pull-request gate."
        />

        <div className="border border-line bg-surface rounded-[4px] p-4 sm:p-6 overflow-x-auto">
          <svg
            viewBox="0 0 960 210"
            className="w-full min-w-[680px] h-auto"
            role="img"
            aria-label="VERITAS architecture diagram: SDK Redactor sends sanitized traces via HTTPS to FastAPI backend with RBAC and HMAC verification, storing inside Postgres FORCE RLS and feeding Wilcoxon CI gates"
          >
            <g fontFamily="ui-monospace, monospace" fontSize="12">
              <rect x="15" y="35" width="195" height="140" rx="4" fill="#1b232e" stroke="#3d4e63" />
              <text x="32" y="64" fill="#6eb0e6" fontWeight="600">01 · CLIENT SDK</text>
              <text x="32" y="88" fill="#f1efea">Python / TypeScript</text>
              <text x="32" y="110" fill="#8792a0">- Pre-egress Luhn mask</text>
              <text x="32" y="130" fill="#8792a0">- No 3xx redirects</text>
              <text x="32" y="150" fill="#8792a0">- Queue batching</text>

              <line x1="210" y1="105" x2="255" y2="105" stroke="#6eb0e6" strokeWidth="1.5" />
              <polygon points="255,100 265,105 255,110" fill="#6eb0e6" />

              <rect x="265" y="35" width="205" height="140" rx="4" fill="#1b232e" stroke="#3d4e63" />
              <text x="282" y="64" fill="#6eb0e6" fontWeight="600">02 · FASTAPI GATE</text>
              <text x="282" y="88" fill="#f1efea">Fail-Closed Auth</text>
              <text x="282" y="110" fill="#8792a0">- HMAC API key scopes</text>
              <text x="282" y="130" fill="#8792a0">- HttpOnly + CSRF</text>
              <text x="282" y="150" fill="#8792a0">- Redis rate limit</text>

              <line x1="470" y1="105" x2="515" y2="105" stroke="#6eb0e6" strokeWidth="1.5" />
              <polygon points="515,100 525,105 515,110" fill="#6eb0e6" />

              <rect x="525" y="35" width="200" height="140" rx="4" fill="#1b232e" stroke="#54c79b" />
              <text x="542" y="64" fill="#54c79b" fontWeight="600">03 · POSTGRES RLS</text>
              <text x="542" y="88" fill="#f1efea">veritas_app Role</text>
              <text x="542" y="110" fill="#8792a0">- FORCE ROW LEVEL SEC</text>
              <text x="542" y="130" fill="#8792a0">- SHA-256 audit chain</text>
              <text x="542" y="150" fill="#8792a0">- Append-only logs</text>

              <line x1="725" y1="105" x2="770" y2="105" stroke="#54c79b" strokeWidth="1.5" />
              <polygon points="770,100 780,105 770,110" fill="#54c79b" />

              <rect x="780" y="35" width="165" height="140" rx="4" fill="#1b232e" stroke="#e5ad4c" />
              <text x="795" y="64" fill="#e5ad4c" fontWeight="600">04 · EVAL &amp; CI</text>
              <text x="795" y="88" fill="#f1efea">veritas_ci.py</text>
              <text x="795" y="110" fill="#8792a0">- Gemini / Simulated</text>
              <text x="795" y="130" fill="#8792a0">- Wilcoxon &amp; Cliff δ</text>
              <text x="795" y="150" fill="#8792a0">- Exit 1 BLOCK gate</text>
            </g>
          </svg>
        </div>
      </EditorialSection>

      {/* Alternating Pillar Deep-Dives */}
      {PILLARS.map((pillar, index) => {
        const isReversed = index % 2 === 1;
        return (
          <EditorialSection
            key={pillar.index}
            tone={index % 2 === 0 ? "canvas" : "surface"}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div
                className={`lg:col-span-5 space-y-4 ${
                  isReversed ? "lg:order-2" : "lg:order-1"
                }`}
              >
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                  PILLAR {pillar.index}
                </p>
                <h2 className="font-serif font-normal text-3xl sm:text-4xl text-ink leading-tight">
                  {pillar.title}
                </h2>
                <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed">
                  {pillar.summary}
                </p>
                <ul className="space-y-2 text-xs sm:text-[13px] text-ink-secondary pt-2 border-t border-line">
                  {pillar.bullets.map((b) => (
                    <li key={b} className="font-mono">
                      - {b}
                    </li>
                  ))}
                </ul>
                <div className="pt-2">
                  <Link href={pillar.href} className="btn-secondary text-xs px-4 py-2">
                    <span>Deep-dive {pillar.title}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div
                className={`lg:col-span-7 ${
                  isReversed ? "lg:order-1" : "lg:order-2"
                }`}
              >
                <ProductFrame
                  src={pillar.img.src}
                  alt={pillar.img.alt}
                  width={pillar.img.width}
                  height={pillar.img.height}
                  label={pillar.img.label}
                />
              </div>
            </div>
          </EditorialSection>
        );
      })}

      <ConversionBand />
    </>
  );
}
