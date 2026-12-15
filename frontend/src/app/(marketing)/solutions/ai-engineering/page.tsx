import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { CodeTabs } from "@/components/marketing/shared/CodeTabs";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { SDK_HOMEPAGE_TABS } from "@/data/marketing/sdk-snippets";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "AI Engineering — Fast Debugging & Regression-Safe Iteration",
  description:
    "Workflows for application and prompt engineers: one-line Python/TypeScript instrumentation, span inspection, diff audits, and regression gating.",
  path: "/solutions/ai-engineering",
});

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Instrument requests without adding latency",
    detail:
      "Wrap model and retrieval calls inside client.trace() or veritas.trace(). Redaction runs locally and buffered threads deliver asynchronously.",
  },
  {
    step: "02",
    title: "Isolate span bottlenecks & redacted payloads",
    detail:
      "Search production traces cleanly across feature names, inspect retrieval timing bars, and verify zero sensitive customer strings escaped masking.",
  },
  {
    step: "03",
    title: "Turn edge-case failures into golden benchmarks",
    detail:
      "Capture buggy completions straight into versioned JSONL test datasets tagged as blocking or major severities.",
  },
  {
    step: "04",
    title: "Verify every prompt candidate before merge",
    detail:
      "Review line diffs side-by-side and require green paired Wilcoxon checks in ci/veritas_ci.py prior to OWNER/ADMIN publish.",
  },
];

export default function AiEngineeringPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Solutions", href: "/solutions" },
              { label: "AI Engineering" },
            ]}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                TRACK 01 · AI &amp; PROMPT ENGINEERING
              </p>
              <h1 className="font-serif font-normal text-4xl sm:text-5xl leading-[1.06] tracking-[-0.025em] text-ink">
                Iterate rapidly without breaking{" "}
                <em className="italic text-accent">yesterday&apos;s wins.</em>
              </h1>
              <p className="text-base text-ink-secondary leading-relaxed">
                Replace scattered print logs and fragile spreadsheet prompt trackers
                with reproducible trace waterfalls, diffs, and pull-request checks.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/register" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                  <span>Start Free Workspace</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/docs" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                  Explore Python &amp; TS SDKs
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <CodeTabs tabs={[SDK_HOMEPAGE_TABS[0], SDK_HOMEPAGE_TABS[1]]} />
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="surface">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              DAILY ENGINEERING LOOP
            </p>
            <h2 className="font-serif font-normal text-3xl text-ink">
              From production bug report to blocked regression PR in minutes
            </h2>
            <div className="border-l-2 border-line-strong pl-5 space-y-6">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.step} className="space-y-1">
                  <p className="text-[11px] font-mono text-accent font-semibold">
                    STEP {item.step}
                  </p>
                  <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                  <p className="text-xs sm:text-[13px] text-ink-secondary leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <ProductFrame
              src="/images/product/prompts.png"
              alt="VERITAS prompt management and diff comparison console"
              width={1280}
              height={972}
              label="WORKFLOW / PROMPT DIFF AUDIT"
            />
          </div>
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
