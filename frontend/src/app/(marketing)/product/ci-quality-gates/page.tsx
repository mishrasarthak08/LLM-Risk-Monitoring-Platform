import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { CodeTabs } from "@/components/marketing/shared/CodeTabs";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { RegressionGateSim } from "@/components/marketing/interactive/RegressionGateSim";
import { SDK_HOMEPAGE_TABS } from "@/data/marketing/sdk-snippets";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "CI Quality Gates — Paired Wilcoxon & Cliff's Delta Releases",
  description:
    "Enforce automated pull-request gates using paired Wilcoxon signed-rank tests, Cliff's Delta effect size, and blocking severity policies.",
  path: "/product/ci-quality-gates",
});

export default function CiQualityGatesPage() {
  return (
    <>
      <section className="inkwell-band border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Product", href: "/product" },
              { label: "CI Quality Gates" },
            ]}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
                05 · STATISTICAL RELEASE GATES
              </p>
              <h1 className="font-serif font-normal text-4xl sm:text-5xl leading-[1.06] tracking-[-0.025em] text-ink">
                Halt unsafe prompt merges with{" "}
                <em className="italic text-accent">exit code 1.</em>
              </h1>
              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                Stop relying on eyeballed prompt tweaks or brittle score averages.{" "}
                <code className="font-mono text-xs text-ink">ci/veritas_ci.py</code> runs paired
                baseline vs. candidate comparisons before code leaves your pull request.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/docs#ci-gates" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                  <span>Configure GitHub Workflow</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/register" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                  Provision Project Key
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <ProductFrame
                src="/images/product/evaluations-regressions.png"
                alt="VERITAS regression gate screen displaying Gate Outcome BLOCK, Wilcoxon p=0.0380, Cliff's delta 0.42"
                width={1280}
                height={720}
                label="CONSOLE / REGRESSION VERDICT"
                priority
              />
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="canvas">
        <SectionHeader
          layout="split"
          kicker="INTERACTIVE POLICY SIMULATOR"
          title="Explore how severity overrides & p-values trigger BLOCK"
          description="Adjust blocking failures, major failures, Wilcoxon p-value, and sample size N to inspect VERITAS's exact branching logic from ci/veritas_ci.py."
        />
        <RegressionGateSim />
      </EditorialSection>

      <EditorialSection tone="surface">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6">
            <CodeTabs tabs={[SDK_HOMEPAGE_TABS[2], SDK_HOMEPAGE_TABS[0]]} />
          </div>
          <div className="lg:col-span-6">
            <ProductFrame
              src="/images/product/projects-keys.png"
              alt="VERITAS projects and scoped expiring API keys management view"
              width={1280}
              height={750}
              label="CONSOLE / SCOPED CI CREDENTIALS"
              caption="Mint dedicated scoped, expiring API credentials per project with instant revocation and zero persistent browser storage of raw secrets."
            />
          </div>
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
