import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Solutions — Workflows for AI Engineering, Platforms & Risk Teams",
  description:
    "How product engineering squads, ML infrastructure teams, and regulated financial institutions adopt VERITAS AI.",
  path: "/solutions",
});

const TRACK_MATRIX = [
  {
    track: "AI Engineering",
    href: "/solutions/ai-engineering",
    owner: "Application & Prompt Engineers",
    primaryGoal: "Ship prompt and RAG iterations without production surprises",
    coreModules: "Python/TS SDK, Trace Waterfall, Prompt Diffs, Dataset Capture",
    enforcement: "Pre-egress redaction + CI exit code 1 regression block",
  },
  {
    track: "ML Platforms",
    href: "/solutions/ml-platforms",
    owner: "Platform & Infrastructure Leads",
    primaryGoal: "Standardize multi-project keys, cost accounting, and drift thresholds",
    coreModules: "Scoped X-API-Key Rotation, YAML Config, Docker/Render Topologies",
    enforcement: "HMAC-peppered keys + Redis rate-limits + atomic budgets",
  },
  {
    track: "Enterprise & SR 11-7",
    href: "/solutions/enterprise",
    owner: "Model Risk & Security Governance",
    primaryGoal: "Maintain tamper-evident audit chains & SR 11-7 validation packages",
    coreModules: "PostgreSQL FORCE RLS, SHA-256 Audit Ledger, SR 11-7 Dossiers",
    enforcement: "NOBYPASSRLS role isolation + append-only evidence logs",
  },
];

export default function SolutionsOverviewPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb items={[{ label: "Solutions" }]} />
          <div className="max-w-3xl space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              ROLE &amp; MATURITY TRACKS
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.025em] text-ink">
              Governance scaled cleanly from first prompt diff to{" "}
              <em className="italic text-accent">audited production.</em>
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Every engineering stakeholder inherits the same underlying source of
              truth—whether debugging a single slow span or certifying supervisory model
              evidence.
            </p>
          </div>
        </div>
      </section>

      <EditorialSection tone="surface">
        <SectionHeader
          kicker="COMPARISON MATRIX"
          title="Select your organizational ownership layer"
        />

        <div className="border border-line-strong bg-canvas rounded-[4px] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-subtle/70 text-[11px] font-mono uppercase tracking-[0.08em] text-ink-muted">
                <th className="p-4">Track</th>
                <th className="p-4">Primary Owner</th>
                <th className="p-4">Objective</th>
                <th className="p-4">Verified Safeguard</th>
                <th className="p-4 text-right">Explore</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {TRACK_MATRIX.map((row) => (
                <tr key={row.href} className="bg-surface hover:bg-canvas/70 transition-colors">
                  <td className="p-4 font-serif text-xl text-ink whitespace-nowrap">
                    {row.track}
                  </td>
                  <td className="p-4 text-xs font-mono text-ink-secondary">{row.owner}</td>
                  <td className="p-4 text-xs sm:text-[13px] text-ink-secondary">
                    {row.primaryGoal}
                  </td>
                  <td className="p-4 text-xs font-mono text-viridian">{row.enforcement}</td>
                  <td className="p-4 text-right whitespace-nowrap">
                    <Link
                      href={row.href}
                      className="inline-flex items-center gap-1 text-xs font-mono text-accent hover:underline"
                    >
                      <span>View Track</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
