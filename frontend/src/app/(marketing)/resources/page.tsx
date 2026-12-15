import React from "react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { ResourceLibrary } from "@/components/marketing/interactive/ResourceLibrary";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Resources — Statistical Methodology, Security & SR 11-7 Briefs",
  description:
    "Evergreen engineering guides explaining paired Wilcoxon CI regression gates, PostgreSQL Row-Level Security pooling, client PII scrubbing, and SR 11-7 mapping.",
  path: "/resources",
});

export default function ResourcesPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb items={[{ label: "Resources" }]} />
          <div className="max-w-3xl space-y-4">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              ENGINEERING BRIEFS &amp; NOTES
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.025em] text-ink">
              Technical depth behind{" "}
              <em className="italic text-accent">measurable AI safety.</em>
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Architecture notes and statistical references grounded directly in the
              VERITAS AI codebase—covering Wilcoxon effect sizing, pooled Postgres RLS,
              client-side Luhn scrubbing, and supervisory governance expectations.
            </p>
          </div>
        </div>
      </section>

      <EditorialSection tone="surface">
        <ResourceLibrary />
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
