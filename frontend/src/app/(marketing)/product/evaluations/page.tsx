import React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { JudgeNonceDemo } from "@/components/marketing/interactive/JudgeNonceDemo";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Evaluations, Deterministic Assertions & Hardened LLM Judges",
  description:
    "Combine deterministic must_mention/must_not checks with nonce-isolated, zero-tool GeminiProvider and SimulatedProvider judges.",
  path: "/product/evaluations",
});

export default function EvaluationsPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Product", href: "/product" },
              { label: "Evaluations" },
            ]}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                03 · EVALUATION ENGINE
              </p>
              <h1 className="font-serif font-normal text-4xl sm:text-5xl leading-[1.06] tracking-[-0.02em] text-ink">
                Deterministic rules plus{" "}
                <em className="italic text-accent">injection-hardened</em> judges.
              </h1>
              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                Evaluate model behavior continuously across multi-case benchmarks with
                explicit empty-output fail-closed rules and clamped numerical scoring.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/register" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                  <span>Run Evaluations Free</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/product/datasets" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                  Explore Golden Datasets
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7">
              <ProductFrame
                src="/images/product/evaluations-runner.png"
                alt="VERITAS evaluation runner displaying CASE-01 through CASE-05 results"
                width={1280}
                height={720}
                label="CONSOLE / EVALUATION RUNNER"
                priority
              />
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="surface">
        <SectionHeader
          kicker="ADVERSARIAL HARDENING (SEC-18)"
          title="Cryptographic nonce boundaries around untrusted outputs"
          description="Model completions evaluated by an LLM judge are untrusted input. VERITAS wraps outputs inside random per-call XML nonces with strict server-side [0, 1] score validation."
        />
        <JudgeNonceDemo />
      </EditorialSection>

      <EditorialSection tone="stone">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-line bg-surface rounded-[4px] p-6 space-y-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
              ENGINE MODE 01 · DETERMINISTIC
            </p>
            <h2 className="font-serif font-normal text-2xl text-ink">
              Zero-latency lexical &amp; policy assertions
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Validate mandatory clauses (<code className="font-mono text-xs">must_mention</code>)
              and prohibited terms (<code className="font-mono text-xs">must_not</code>). Empty
              or whitespace-only completions fail closed rather than passing checks by omission.
            </p>
          </div>

          <div className="border border-line bg-surface rounded-[4px] p-6 space-y-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
              ENGINE MODE 02 · RUNTIME JUDGE ADAPTERS
            </p>
            <h2 className="font-serif font-normal text-2xl text-ink">
              Built-in Gemini &amp; Simulated providers
            </h2>
            <ul className="space-y-2 text-xs sm:text-[13px] text-ink-secondary">
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-viridian shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>GeminiProvider:</strong> Executes via google-genai (gemini-2.5-flash) with async timeout, circuit breaker, and atomic FOR UPDATE project budget locks.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-viridian shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>SimulatedProvider:</strong> Deterministic offline execution ideal for air-gapped CI smoke checks with zero external API charges.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-viridian shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Calibration API:</strong> Align evaluator rubrics against human review via Cohen&apos;s kappa thresholds in config/thresholds.yaml.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
