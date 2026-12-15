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
  title: "Enterprise & SR 11-7 — Regulated AI Model Risk Governance",
  description:
    "Map LLM monitoring, outcomes analysis, and challenger validation directly to Federal Reserve SR 11-7 / OCC 2011-12 expectations.",
  path: "/solutions/enterprise",
});

const SR117_TABLE = [
  {
    expectation: "Ongoing monitoring of model behavior",
    artifact: "Drift detectors (KS, Z-prop, PSI) + change-triggered regressions logged to run_traces and drift_events.",
  },
  {
    expectation: "Outcomes analysis comparing actual vs. expected",
    artifact: "Versioned regression_case_results with explicit criteria & formula-safe CSV / JSON governance reports.",
  },
  {
    expectation: "Independent challenger benchmarking",
    artifact: "LLM-as-judge calibrated against independent human review via Cohen's kappa thresholds in config/thresholds.yaml.",
  },
  {
    expectation: "Documentation sufficient for third-party review",
    artifact: "Golden-set case provenance, documented aggregation rubrics, and explicit threshold rationales.",
  },
  {
    expectation: "Controlled change management & accountability",
    artifact: "Immutable prompt versions, CI BLOCK gates, and OWNER/ADMIN approved_by identity records.",
  },
  {
    expectation: "Tamper-evident evidentiary audit trail",
    artifact: "Append-only tables verified by SHA-256 hash chaining and PostgreSQL FORCE ROW LEVEL SECURITY.",
  },
];

export default function EnterpriseSolutionsPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Solutions", href: "/solutions" },
              { label: "Enterprise & SR 11-7" },
            ]}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                TRACK 03 · MODEL RISK &amp; GOVERNANCE
              </p>
              <h1 className="font-serif font-normal text-4xl sm:text-5xl leading-[1.06] tracking-[-0.025em] text-ink">
                Auditable AI evidence grounded in{" "}
                <em className="italic text-accent">SR 11-7</em> principles.
              </h1>
              <p className="text-base text-ink-secondary leading-relaxed">
                Financial and regulated teams cannot govern LLMs with ad-hoc spreadsheets.
                VERITAS maps model development, challenger validation, and ongoing
                drift monitoring directly onto verifiable database ledgers.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/contact?topic=security-review" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                  <span>Request Architecture &amp; Risk Briefing</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/security" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                  Read Full Security Ledger
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <ProductFrame
                src="/images/product/dashboard-dark.png"
                alt="VERITAS executive telemetry and CI comparison status in Deep Inkwell dark mode"
                width={1280}
                height={1171}
                label="GOVERNANCE / RISK POSTURE"
              />
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="surface">
        <SectionHeader
          kicker="REGULATORY TRACEABILITY · docs/compliance/SR11_7_Mapping.md"
          title="Federal Reserve SR 11-7 / OCC 2011-12 alignment matrix"
          description="Literal mapping between supervisory expectations and technical artifacts implemented inside VERITAS."
        />

        <div className="border border-line-strong bg-canvas rounded-[4px] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-subtle/70 text-[11px] font-mono uppercase tracking-[0.08em] text-ink-muted">
                <th className="p-4 w-2/5">Supervisory Expectation</th>
                <th className="p-4">VERITAS System Artifact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {SR117_TABLE.map((row) => (
                <tr key={row.expectation} className="bg-surface">
                  <td className="p-4 font-medium text-ink align-top">{row.expectation}</td>
                  <td className="p-4 text-xs sm:text-[13px] font-mono text-ink-secondary leading-relaxed">
                    {row.artifact}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-5 text-xs text-ink-muted leading-relaxed">
          Disclosure: Alignment with SR 11-7 control workflows assists internal validation teams
          and does not constitute formal regulatory attestation or third-party SOC 2 / ISO 27001 certification.
          See <Link href="/security" className="text-accent hover:underline">/security</Link> for
          verified Stage 2 vs. Stage 3 scope.
        </p>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
