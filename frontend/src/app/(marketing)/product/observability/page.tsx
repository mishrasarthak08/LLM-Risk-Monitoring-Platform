import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { RedactionSandbox } from "@/components/marketing/interactive/RedactionSandbox";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Observability & Pre-Egress Redaction",
  description:
    "Inspect nested LLM trace waterfalls, track spend across Gemini, GPT, and Claude identifiers, and redact SSNs, cards, emails, and secrets locally before upload.",
  path: "/product/observability",
});

const PRICING_TABLE_MODELS = [
  { model: "gemini-2.5-flash", input: "$0.000075", output: "$0.000300" },
  { model: "gemini-1.5-pro", input: "$0.001250", output: "$0.005000" },
  { model: "gpt-4o-2026-03-01", input: "$0.005000", output: "$0.015000" },
  { model: "gpt-3.5-turbo", input: "$0.000500", output: "$0.001500" },
  { model: "claude-3-haiku-20240307", input: "$0.000250", output: "$0.001250" },
  { model: "claude-3-5-sonnet-20241022", input: "$0.003000", output: "$0.015000" },
];

export default function ObservabilityPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Product", href: "/product" },
              { label: "Observability" },
            ]}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                01 · TELEMETRY &amp; PRIVACY
              </p>
              <h1 className="font-serif font-normal text-4xl sm:text-5xl leading-[1.06] tracking-[-0.02em] text-ink">
                Full span attribution with{" "}
                <em className="italic text-accent">zero unredacted egress.</em>
              </h1>
              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                VERITAS captures request latency, nested retrieval spans, token spend,
                and error payloads while scrubbing sensitive fields directly inside your
                application runtime before HTTPS transmission.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/register" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                  <span>Start Tracing Free</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/docs#python-sdk" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                  Read SDK Instrumentation
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7">
              <ProductFrame
                src="/images/product/traces.png"
                alt="VERITAS split-pane trace waterfall showing redacted SSN input payload"
                width={1280}
                height={933}
                label="CONSOLE / TRACE WATERFALL"
                caption="Captured directly from the VERITAS Trace Inspector: [REDACTED_SSN] applied before ingestion alongside nested execution spans."
                priority
              />
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="surface">
        <SectionHeader
          kicker="INTERACTIVE VERIFICATION"
          title="Test client-side Luhn & token scrubbing live"
          description="This sandbox runs the exact regular expressions and Luhn mod-10 verification logic shipped in VERITAS's Python and TypeScript SDKs."
        />
        <RedactionSandbox />
      </EditorialSection>

      <EditorialSection tone="stone">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              SPEND ATTRIBUTION · config/model_pricing.yaml
            </p>
            <h2 className="font-serif font-normal text-3xl text-ink">
              Model-agnostic trace cost tracking
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Every ingested trace calculates input/output spend deterministically from{" "}
              <code className="font-mono text-xs text-ink">config/model_pricing.yaml</code>{" "}
              and accepts any custom model identifier. Note that built-in automated LLM
              judge scoring uses configured Gemini or Simulated providers.
            </p>

            <div className="border border-line bg-surface rounded-[4px] overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="border-b border-line bg-subtle/60 text-ink-muted uppercase">
                  <tr>
                    <th className="px-3.5 py-2.5">Model Identifier</th>
                    <th className="px-3.5 py-2.5">Input / 1K</th>
                    <th className="px-3.5 py-2.5">Output / 1K</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {PRICING_TABLE_MODELS.map((row) => (
                    <tr key={row.model}>
                      <td className="px-3.5 py-2 text-ink">{row.model}</td>
                      <td className="px-3.5 py-2 text-ink-secondary tabular-nums">{row.input}</td>
                      <td className="px-3.5 py-2 text-ink-secondary tabular-nums">{row.output}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-6">
            <ProductFrame
              src="/images/product/dashboard-light.png"
              darkSrc="/images/product/dashboard-dark.png"
              alt="VERITAS Telemetry Dashboard in Limestone Light and Deep Inkwell Dark themes"
              width={1280}
              height={1171}
              label="CONSOLE / OVERVIEW METRICS"
              caption="Switch between Light and Dark mode captures to inspect latency, request volume, cost aggregation, and active triage queues."
            />
          </div>
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
