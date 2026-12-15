import React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowRight, Check, Lock, ShieldCheck, X } from "lucide-react";
import {
  HOMEPAGE_FAQS,
  createMarketingMetadata,
} from "@/data/marketing/site-content";
import { SDK_HOMEPAGE_TABS } from "@/data/marketing/sdk-snippets";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { CodeTabs } from "@/components/marketing/shared/CodeTabs";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { HeroSpecimen } from "@/components/marketing/interactive/HeroSpecimen";
import { LifecycleDiagram } from "@/components/marketing/interactive/LifecycleDiagram";
import { ProductGallery } from "@/components/marketing/interactive/ProductGallery";
import { FaqAccordion } from "@/components/marketing/interactive/FaqAccordion";
import { buildCanonical } from "@/lib/site";

export const metadata = createMarketingMetadata({
  title: "VERITAS AI — Metrology-Grade LLM Observability & Regression Gates",
  description:
    "Pre-egress PII redaction, immutable prompt version diffs, and paired Wilcoxon statistical CI gates built on PostgreSQL Row-Level Security.",
  path: "/",
});

const PROBLEM_CONTRAST = {
  withoutVeritas: [
    "Silent fallback or unredacted customer SSNs shipped in payload logs",
    "Manual 'vibe-check' prompt edits pushed directly to production without diff audit",
    "Naive mean eval scores hiding severe tail regressions on critical compliance cases",
    "Application-layer filters without PostgreSQL Row-Level Security guarantees",
  ],
  withVeritas: [
    "Pre-egress Luhn + secret redaction inside Python & TypeScript SDKs before upload",
    "Immutable prompt versions with Unified/Split diffs & OWNER/ADMIN publish gates",
    "Paired Wilcoxon p-value + Cliff's delta blocking CI pipelines with exit code 1",
    "PostgreSQL FORCE ROW LEVEL SECURITY + SHA-256 hash-chained audit records",
  ],
};

const BUYER_SOLUTIONS = [
  {
    code: "TRACK 01",
    title: "AI & Prompt Engineering",
    summary:
      "Inspect nested span waterfalls, compare prompt diffs side-by-side, and promote failing traces straight into versioned golden test cases.",
    metric: "Zero-dependency SDKs + Unified Diffs",
    href: "/solutions/ai-engineering",
  },
  {
    code: "TRACK 02",
    title: "ML Platform Engineering",
    summary:
      "Standardize scoped expiring API keys (vai_live_*), centralize YAML pricing and statistical thresholds, and self-host cleanly via Docker or Render.",
    metric: "Scoping + model_pricing.yaml + thresholds.yaml",
    href: "/solutions/ml-platforms",
  },
  {
    code: "TRACK 03",
    title: "Enterprise & SR 11-7 Risk",
    summary:
      "Map ongoing monitoring, outcomes analysis, and challenger calibration evidence to Federal Reserve SR 11-7 with tamper-evident SHA-256 audit logs.",
    metric: "FORCE ROW LEVEL SECURITY + JSON/CSV Dossiers",
    href: "/solutions/enterprise",
  },
];

const SECURITY_PILLARS = [
  {
    title: "Fail-Closed Auth & HMAC Keys",
    detail:
      "HttpOnly + CSRF session cookies paired with refresh-token reuse revocation, alongside HMAC-peppered scoped and expiring X-API-Key machine credentials.",
  },
  {
    title: "PostgreSQL FORCE RLS",
    detail:
      "Migration 0003 enforces USING and WITH CHECK row policies across projects and child tables under restricted NOBYPASSRLS role veritas_app.",
  },
  {
    title: "Nonce-Isolated Evaluators",
    detail:
      "LLM judges operate with zero tool permissions inside cryptographic nonce XML boundaries and enforce strict [0, 1] server-side numeric clamping.",
  },
  {
    title: "SR 11-7 Control Mapping",
    detail:
      "Append-only SHA-256 hash-chained audit ledgers and formula-safe governance exports mapped cleanly in docs/compliance/SR11_7_Mapping.md.",
  },
];

export default async function MarketingHomePage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "VERITAS AI",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Linux, macOS, Docker",
        url: buildCanonical("/"),
        description:
          "Open-source LLM risk monitoring, pre-egress PII redaction, immutable prompt versioning, and paired Wilcoxon CI quality gates.",
        license: "https://opensource.org/licenses/MIT",
      },
      {
        "@type": "FAQPage",
        mainEntity: HOMEPAGE_FAQS.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* § 00 Asymmetric Split Hero */}
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                § 00 · LLM METROLOGY &amp; RELEASE GOVERNANCE
              </p>

              <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[56px] leading-[1.04] tracking-[-0.025em] text-ink">
                Ship production LLMs backed by{" "}
                <em className="italic text-accent">statistical proof.</em>
              </h1>

              <p className="text-base sm:text-[17px] text-ink-secondary leading-relaxed max-w-xl">
                VERITAS AI combines pre-egress PII redaction, immutable prompt diffs,
                and paired Wilcoxon CI regression gates so teams never release unverified
                prompt or model behavior into production.
              </p>

              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/register"
                    className="btn-primary text-xs sm:text-sm px-5 py-2.5 whitespace-nowrap"
                  >
                    <span>Create Free Workspace</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/contact"
                    className="btn-secondary text-xs sm:text-sm px-5 py-2.5 whitespace-nowrap"
                  >
                    Book Architecture Demo
                  </Link>
                </div>
                <div>
                  <Link
                    href="/docs#quickstart"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-ink-secondary hover:text-accent underline decoration-line-strong underline-offset-4 transition-colors"
                  >
                    <span>Self-Host Quickstart Guide</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="pt-4 border-t border-line grid grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.1em] text-ink-muted">
                    License
                  </p>
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-ink">
                    MIT Open Source
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.1em] text-ink-muted">
                    Isolation
                  </p>
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-ink">
                    Postgres RLS
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.1em] text-ink-muted">
                    CI Gates
                  </p>
                  <p className="mt-1 text-xs sm:text-sm font-semibold text-ink">
                    Wilcoxon + δ
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroSpecimen />
            </div>
          </div>
        </div>
      </section>

      {/* § 01 Inverted Contrast Problem Band */}
      <EditorialSection tone="inkwell" id="problem">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              § 01 · WHY PRODUCTION PROMPTS SILENTLY DRIFT
            </p>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] tracking-[-0.02em] text-ink mt-3">
              Logs tell you what broke yesterday.{" "}
              <em className="italic text-accent">Not whether today&apos;s deploy is safe.</em>
            </h2>
            <p className="mt-4 text-sm sm:text-base text-ink-secondary leading-relaxed">
              Generic observability viewers record completions after the damage is done—leaving
              SSNs in plaintext buckets and allowing silent policy regressions past CI.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-line bg-surface rounded-[4px] p-5 space-y-3.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-carmine">
                Ad-Hoc Telemetry
              </p>
              <ul className="space-y-3">
                {PROBLEM_CONTRAST.withoutVeritas.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-ink-secondary">
                    <X className="w-4 h-4 text-carmine shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-accent/50 bg-surface rounded-[4px] p-5 space-y-3.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-viridian">
                VERITAS Metrology
              </p>
              <ul className="space-y-3">
                {PROBLEM_CONTRAST.withVeritas.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-ink">
                    <Check className="w-4 h-4 text-viridian shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </EditorialSection>

      {/* § 02 5-Stage Lifecycle Pipeline */}
      <EditorialSection tone="canvas" id="lifecycle">
        <SectionHeader
          layout="split"
          kicker="§ 02 · CLOSED-LOOP GOVERNANCE"
          title="Five enforced checkpoints from inference capture to release gate"
          description="Select any stage below to inspect the exact VERITAS subsystem, API boundary, and statistical contract governing it."
        />
        <LifecycleDiagram />
      </EditorialSection>

      {/* § 03 Real Product Proof Gallery */}
      <EditorialSection tone="surface" id="product-proof">
        <SectionHeader
          layout="split"
          kicker="§ 03 · VERIFIED CONSOLE ARTIFACTS"
          title="Every instrument rendered from the running platform"
          description="Explore unedited VERITAS captures—including switchable Limestone Light and Deep Inkwell Dark console previews, split trace waterfalls, diffs, and Wilcoxon regression gates."
          action={
            <Link
              href="/product"
              className="btn-secondary text-xs px-4 py-2 whitespace-nowrap"
            >
              View Full Platform Overview
            </Link>
          }
        />
        <ProductGallery />
      </EditorialSection>

      {/* § 04 Buyer Solutions Tracks */}
      <EditorialSection tone="stone" id="solutions">
        <SectionHeader
          kicker="§ 04 · TAILORED WORKFLOWS"
          title="Built for teams accountable for quality, security, and auditability"
          description="Select the track closest to your team's ownership boundary."
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {BUYER_SOLUTIONS.map((track) => (
            <Link
              key={track.href}
              href={track.href}
              className="group border border-line bg-surface hover:border-accent rounded-[4px] p-6 flex flex-col justify-between gap-6 transition-colors"
            >
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
                  {track.code}
                </p>
                <h3 className="font-serif font-normal text-2xl text-ink mt-2 group-hover:text-accent transition-colors">
                  {track.title}
                </h3>
                <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
                  {track.summary}
                </p>
              </div>
              <div className="pt-4 border-t border-line flex items-center justify-between gap-2 text-xs font-mono text-ink-muted">
                <span className="truncate">{track.metric}</span>
                <ArrowRight
                  className="w-3.5 h-3.5 text-accent shrink-0 group-hover:translate-x-0.5 transition-transform"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      </EditorialSection>

      {/* § 05 Developer & SDK Spread (Inverted Dark) */}
      <EditorialSection tone="inkwell" id="sdk">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              § 05 · INSTRUMENTATION &amp; CI CLI
            </p>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl leading-[1.08] tracking-[-0.02em] text-ink">
              Drop-in SDKs with{" "}
              <em className="italic text-accent">zero third-party runtime bloat.</em>
            </h2>
            <p className="text-sm sm:text-[15px] text-ink-secondary leading-relaxed">
              Both Python and TypeScript clients scrub credentials locally, enforce strict
              HTTPS and no-redirect safety, and batch telemetry asynchronously outside your
              request critical path.
            </p>
            <ul className="space-y-2.5 text-xs sm:text-[13px] text-ink-secondary border-t border-line pt-4">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-viridian shrink-0" aria-hidden="true" />
                <span>
                  Python client runs on stdlib (<code className="font-mono text-ink">Queue</code> worker,{" "}
                  <code className="font-mono text-ink">urllib</code>)
                </span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-viridian shrink-0" aria-hidden="true" />
                <span>Masks SSNs, Luhn cards, emails, JWTs &amp; keys before egress</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-viridian shrink-0" aria-hidden="true" />
                <span>
                  Headless <code className="font-mono text-ink">ci/veritas_ci.py</code> gates PR merges in GitHub Actions
                </span>
              </li>
            </ul>
            <div className="pt-2">
              <Link
                href="/docs"
                className="btn-secondary text-xs sm:text-sm px-4 py-2.5 whitespace-nowrap"
              >
                <span>Open Developer Docs</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <CodeTabs tabs={SDK_HOMEPAGE_TABS} />
          </div>
        </div>
      </EditorialSection>

      {/* § 06 Security & SR 11-7 Control Matrix */}
      <EditorialSection tone="canvas" id="security-posture">
        <SectionHeader
          layout="split"
          kicker="§ 06 · ENTERPRISE TRUST LEDGER"
          title="Multi-tenant containment engineered at the SQL row level"
          description="VERITAS publishes verified Stage 2 application and PostgreSQL controls openly alongside our honest Stage 3 roadmap—no unverified compliance badges."
          action={
            <Link
              href="/security"
              className="btn-primary text-xs px-4 py-2 whitespace-nowrap"
            >
              <span>Inspect Security Ledger</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </Link>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SECURITY_PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="border border-line bg-surface rounded-[4px] p-5 space-y-2.5"
            >
              <div className="flex items-center gap-2 text-viridian">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-[10px] font-mono uppercase tracking-[0.12em]">
                  VERIFIED STAGE 2
                </span>
              </div>
              <h3 className="text-sm font-semibold text-ink">{pillar.title}</h3>
              <p className="text-xs sm:text-[13px] text-ink-secondary leading-relaxed">
                {pillar.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 border border-line bg-surface rounded-[3px] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-ochre shrink-0" aria-hidden="true" />
            <span>
              <strong>Transparency note:</strong> VERITAS does not claim SOC 2 Type II or ISO
              27001 certification. Calibration, drift, and audit viewer screens remain API-only until Stage 3.
            </span>
          </div>
          <Link href="/security#stage3" className="font-mono text-accent hover:underline shrink-0">
            Read Stage 3 disclosure -&gt;
          </Link>
        </div>
      </EditorialSection>

      {/* § 07 Technical FAQ */}
      <EditorialSection tone="surface" id="faq">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              § 07 · TECHNICAL FAQ
            </p>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl leading-[1.08] tracking-[-0.02em] text-ink mt-2.5">
              Architecture answers without marketing fog
            </h2>
            <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
              Need specifics on self-hosting, statistical power warnings, or deployment topology?
            </p>
            <Link
              href="/contact"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-mono text-accent hover:underline"
            >
              <span>Ask an engineer directly</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="lg:col-span-8">
            <FaqAccordion items={HOMEPAGE_FAQS} />
          </div>
        </div>
      </EditorialSection>

      {/* § 08 Closing Conversion */}
      <ConversionBand />
    </>
  );
}
