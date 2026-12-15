import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { PromptDiffLab } from "@/components/marketing/interactive/PromptDiffLab";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Prompt Management, Semantic Diffs & RBAC Governance",
  description:
    "Inspect Unified and Split diffs across immutable SHA-256 prompt versions and restrict live promotion strictly to OWNER and ADMIN project roles.",
  path: "/product/prompt-management",
});

export default function PromptManagementPage() {
  return (
    <>
      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Product", href: "/product" },
              { label: "Prompt Management" },
            ]}
          />
          <div className="max-w-3xl space-y-5 mb-10">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              02 · IMMUTABLE PROMPT CONTROL
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.025em] text-ink">
              Treat prompt templates with the same rigor as{" "}
              <em className="italic text-accent">database migrations.</em>
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Every candidate change is hashed, diffed line-by-line within tenant-scoped
              boundaries, tested against golden corpora, and promoted only by authorized maintainers.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                <span>Version Your First Prompt</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link href="/product/ci-quality-gates" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                Connect Prompts to CI Gates
              </Link>
            </div>
          </div>

          <ProductFrame
            src="/images/product/prompts.png"
            alt="VERITAS prompt management console showing published version history and unified line diff"
            width={1280}
            height={972}
            label="CONSOLE / PROMPT REGISTRY"
            priority
          />
        </div>
      </section>

      <EditorialSection tone="surface">
        <SectionHeader
          layout="split"
          kicker="INTERACTIVE DIFF & RBAC LAB"
          title="Compare Unified vs. Split diffs and test role guards"
          description="Toggle diff views below and inspect how FastAPI server-side RBAC enforces promotion privileges across project members."
        />
        <PromptDiffLab />
      </EditorialSection>

      <EditorialSection tone="inkwell">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              code: "IMMUTABILITY",
              title: "No Silent Live Overwrites",
              detail:
                "Published prompt versions cannot be altered in place. Every edit creates a discrete revision identifier tied to downstream evaluation records.",
            },
            {
              code: "ISOLATION (SEC-01/02)",
              title: "Project-Verified Diff Joins",
              detail:
                "POST /api/v1/prompts/diff verifies both compared revision IDs belong to the caller's authorized project—blocking cross-tenant diff probing cleanly.",
            },
            {
              code: "MACHINE KEY SCOPING",
              title: "Write Keys Cannot Publish",
              detail:
                "Ingestion-scoped X-API-Key machine credentials can stream telemetry but are rejected (HTTP 403) when attempting control-plane prompt promotion.",
            },
          ].map((card) => (
            <div
              key={card.code}
              className="border border-line bg-surface rounded-[4px] p-5 space-y-2.5"
            >
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
                {card.code}
              </p>
              <h2 className="font-serif font-normal text-2xl text-ink">{card.title}</h2>
              <p className="text-xs sm:text-[13px] text-ink-secondary leading-relaxed">
                {card.detail}
              </p>
            </div>
          ))}
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
