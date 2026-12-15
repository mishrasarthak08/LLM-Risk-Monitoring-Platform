import React from "react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { DocsPortal } from "@/components/marketing/interactive/DocsPortal";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Developer Documentation — SDKs, HTTP API, CI Gates & Self-Hosting",
  description:
    "Canonical reference for the VERITAS Python and TypeScript SDKs, POST /api/v1/traces/ingest contract, YAML thresholds, and Docker/Render deployment.",
  path: "/docs",
});

export default function DocsPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-12 sm:pt-16 sm:pb-16">
          <Breadcrumb items={[{ label: "Docs" }]} />
          <div className="max-w-3xl space-y-4">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              DEVELOPER REFERENCE
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl leading-[1.06] tracking-[-0.025em] text-ink">
              VERITAS Engineering Documentation
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Integrate client redaction SDKs, configure statistical gate policies, and
              deploy self-hosted VERITAS containers end to end.
            </p>
          </div>
        </div>
      </section>

      <EditorialSection tone="canvas">
        <DocsPortal />
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
