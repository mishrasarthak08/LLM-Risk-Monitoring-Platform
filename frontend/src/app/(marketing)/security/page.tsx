import React from "react";
import Link from "next/link";
import { ArrowRight, AlertTriangle, ShieldCheck } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { createMarketingMetadata } from "@/data/marketing/site-content";
import { GITHUB_REPO_URL } from "@/lib/site";

export const metadata = createMarketingMetadata({
  title: "Security Architecture — Isolation, Audit Chain & Stage 3 Disclosure",
  description:
    "Inspect verified Stage 2 controls—fail-closed auth, PostgreSQL FORCE RLS, SHA-256 hash-chained audit logs, and transparent Stage 3 scope.",
  path: "/security",
});

const VERIFIED_CONTROLS = [
  {
    id: "AUTH & SESSION",
    control: "Fail-Closed Auth & Cookie Lifecycle",
    implementation:
      "Zero anonymous fallback. Short-lived HttpOnly JWT cookies paired with CSRF verification, logout jti revocation, and token_valid_after refresh-reuse invalidation across sessions.",
  },
  {
    id: "MACHINE KEYS",
    control: "Scoped, Expiring HMAC-Peppered API Keys",
    implementation:
      "API credentials hash via HMAC-SHA256 keyed with server API_KEY_PEPPER, enforce scopes (traces:write vs ci:run) and expirations, and reveal plaintext strictly once at minting.",
  },
  {
    id: "DATABASE RLS",
    control: "PostgreSQL FORCE ROW LEVEL SECURITY",
    implementation:
      "Migration 0003 binds USING and WITH CHECK isolation policies across projects, 15 direct tables, 8 two-hop tables, and dataset_cases under restricted NOBYPASSRLS role veritas_app.",
  },
  {
    id: "AUDIT LEDGER",
    control: "Append-Only SHA-256 Hash Chain",
    implementation:
      "Immutable evidence logs link sequentially using canonical SHA-256 hashing over locked audit rows, blocking retrospective tampering or silent deletion.",
  },
  {
    id: "CLIENT REDACTION",
    control: "Pre-Egress PII & Secret Scrubbing",
    implementation:
      "Python & TypeScript SDKs apply regex + Luhn checks locally for SSNs, cards, emails, JWTs, Bearer headers, and keys before TLS ingestion with 3xx redirects blocked.",
  },
  {
    id: "EVAL GUARDRAILS",
    control: "Nonce-Isolated Clamped Evaluators",
    implementation:
      "LLM judges carry zero tool permissions, separate system instructions from nonce-enveloped outputs, reject NaN/Inf/booleans, and clamp all scores strictly to [0, 1].",
  },
  {
    id: "REPORT EXPORTS",
    control: "Formula-Safe CSV & Nonce CSP Headers",
    implementation:
      "Governance report cells neutralize spreadsheet formula prefixes, while Next.js proxy.ts emits per-request nonced Content-Security-Policy, HSTS, and X-Frame-Options: DENY.",
  },
];

const STAGE3_ITEMS = [
  "Third-party certifications: VERITAS does not currently hold SOC 2 Type II, ISO 27001, HIPAA, or GDPR compliance certifications.",
  "API-ready subsystems awaiting dedicated frontend screens: Human annotation Calibration UI, Drift Monitor viewer, Audit Log explorer UI, and self-serve MFA / password-reset flows in the browser.",
  "Async worker dispatch & exports: Full Celery background execution (HTTP 202 async trigger) for large regression suites, native PDF dossier rendering, GDPR erasure workflows, and OTel/Slack webhook dispatch.",
];

export default function SecurityPage() {
  return (
    <>
      <section className="inkwell-band border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb items={[{ label: "Security" }]} />
          <div className="max-w-3xl space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-viridian">
              VERIFIED TRUST ARCHITECTURE · STAGE 2 CLOSURE
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.025em] text-ink">
              Zero trust by convention. Tenant containment enforced in{" "}
              <em className="italic text-accent">PostgreSQL rows.</em>
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Every security claim on this page maps directly to hardened controls in{" "}
              <code className="font-mono text-xs text-ink">docs/audit/STAGE2_CLOSURE_REPORT.md</code>—plus
              a transparent accounting of what remains API-only or planned for Stage 3.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/contact?topic=security-review" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                <span>Schedule Security Walkthrough</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <a
                href={`${GITHUB_REPO_URL}/blob/main/docs/audit/STAGE2_CLOSURE_REPORT.md`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs sm:text-sm px-4 py-2.5"
              >
                Read Audit Report on GitHub
              </a>
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="canvas">
        <SectionHeader
          kicker="VERIFIED ENGINEERING CONTROLS"
          title="Defense-in-depth from SDK memory to pooled database connections"
        />

        <div className="border border-line-strong bg-surface rounded-[4px] divide-y divide-line">
          {VERIFIED_CONTROLS.map((row) => (
            <div
              key={row.id}
              className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-6 items-start"
            >
              <div className="lg:col-span-4 space-y-1">
                <div className="flex items-center gap-2 text-viridian">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[11px] font-mono uppercase tracking-[0.1em]">
                    {row.id}
                  </span>
                </div>
                <h2 className="text-base font-semibold text-ink">{row.control}</h2>
              </div>
              <div className="lg:col-span-8">
                <p className="text-sm text-ink-secondary leading-relaxed">
                  {row.implementation}
                </p>
              </div>
            </div>
          ))}
        </div>
      </EditorialSection>

      <EditorialSection tone="surface" id="stage3">
        <div className="border border-ochre/50 bg-canvas rounded-[4px] p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-ochre">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="text-xs font-mono uppercase tracking-[0.12em] font-semibold">
              Transparent Disclosure · Uncertified Status &amp; Stage 3 Scope
            </span>
          </div>
          <h2 className="font-serif font-normal text-2xl sm:text-3xl text-ink">
            What VERITAS deliberately discloses before evaluation
          </h2>
          <ul className="space-y-3 text-sm text-ink-secondary leading-relaxed">
            {STAGE3_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="font-mono text-ochre font-bold">-</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
