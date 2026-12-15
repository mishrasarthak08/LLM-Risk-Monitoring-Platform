import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { DatasetValidator } from "@/components/marketing/interactive/DatasetValidator";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Golden Datasets & Severity Corpora",
  description:
    "Curate versioned JSONL benchmark cases with blocking, major, and minor severities sourced directly from production failures.",
  path: "/product/datasets",
});

const SEVERITY_TIERS = [
  {
    tier: "blocking",
    badgeClass: "text-carmine border-carmine/40",
    policy: "1+ newly failing case -> BLOCK (Exit Code 1)",
    useCases: "PII disclosures, regulatory misstatements, hard policy bypasses.",
  },
  {
    tier: "major",
    badgeClass: "text-ochre border-ochre/40",
    policy: "3+ newly failing cases -> BLOCK (Exit Code 1)",
    useCases: "Missing covenant details, factual omissions, flawed numerical reasoning.",
  },
  {
    tier: "minor",
    badgeClass: "text-accent border-accent/40",
    policy: "Tracked in paired Wilcoxon / mean delta trends",
    useCases: "Conciseness, tone formatting, stylistic preference adjustments.",
  },
];

export default function DatasetsPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Product", href: "/product" },
              { label: "Golden Datasets" },
            ]}
          />
          <div className="max-w-3xl space-y-5 mb-10">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              04 · BENCHMARK CORPORA
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.025em] text-ink">
              Turn yesterday&apos;s production misses into{" "}
              <em className="italic text-accent">permanent</em> regression walls.
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Import structured JSONL cases with explicit severity weights, version corpora
              cleanly, and convert real flagged traces into repeatable unit checks.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                <span>Create Dataset Corpus</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link href="/product/ci-quality-gates" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                Inspect Gate Enforcement
              </Link>
            </div>
          </div>

          <ProductFrame
            src="/images/product/evaluations-datasets.png"
            alt="VERITAS golden dataset screen displaying versioned cases with blocking, major, and minor severities"
            width={1280}
            height={720}
            label="CONSOLE / GOLDEN DATASETS"
            priority
          />
        </div>
      </section>

      <EditorialSection tone="surface">
        <SectionHeader
          kicker="INTERACTIVE JSONL SCHEMA VALIDATOR"
          title="Author and validate benchmark rows"
          description="Edit the JSONL rows below to preview how VERITAS validates severity metadata and input payloads prior to versioned import."
        />
        <DatasetValidator />
      </EditorialSection>

      <EditorialSection tone="stone">
        <SectionHeader
          kicker="SEVERITY TAXONOMY"
          title="How case severity translates directly into release decisions"
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SEVERITY_TIERS.map((item) => (
            <div
              key={item.tier}
              className="border border-line bg-surface rounded-[4px] p-5 space-y-3"
            >
              <span
                className={`inline-block text-[11px] font-mono uppercase px-2 py-0.5 rounded border ${item.badgeClass}`}
              >
                {item.tier}
              </span>
              <p className="text-xs font-mono font-semibold text-ink">{item.policy}</p>
              <p className="text-xs sm:text-[13px] text-ink-secondary leading-relaxed">
                {item.useCases}
              </p>
            </div>
          ))}
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
