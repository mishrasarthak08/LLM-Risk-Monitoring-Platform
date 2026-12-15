import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { ProductFrame } from "@/components/marketing/shared/ProductFrame";
import { ConversionBand } from "@/components/marketing/shared/ConversionBand";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "ML Platforms — Multi-Project Infrastructure & Key Governance",
  description:
    "Standardize HMAC-peppered API keys, YAML threshold governance, atomic LLM budget controls, and Docker/Render self-hosting.",
  path: "/solutions/ml-platforms",
});

export default function MlPlatformsPage() {
  return (
    <>
      <section className="inkwell-band border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb
            items={[
              { label: "Solutions", href: "/solutions" },
              { label: "ML Platforms" },
            ]}
          />
          <div className="max-w-3xl space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              TRACK 02 · ML PLATFORM ENGINEERING
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.025em] text-ink">
              Standardized keys, thresholds, and{" "}
              <em className="italic text-accent">predictable infrastructure.</em>
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Give every product squad self-serve telemetry within explicit project
              isolation boundaries, fail-closed Redis rate limits, and declarative YAML config.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/docs#self-hosting" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                <span>Inspect Self-Hosting Spec</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link href="/pricing" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                Compare MIT vs Commercial
              </Link>
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="canvas">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              CREDENTIAL HYGIENE &amp; QUOTAS
            </p>
            <h2 className="font-serif font-normal text-3xl text-ink">
              One-time secret reveal, HMAC hashing &amp; atomic project locks
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              API credentials never persist in plaintext database columns or long-lived React state.
              Keys carry explicit permission scopes and expirations, while daily judge execution
              quotas lock cleanly at the project row level to stop billing runaways.
            </p>
            <ul className="space-y-2.5 border-t border-line pt-4 text-xs font-mono text-ink-secondary">
              <li>- Scoped tokens: traces:write cannot publish production prompts</li>
              <li>- HMAC-SHA256 keyed with server API_KEY_PEPPER</li>
              <li>- Fail-closed Redis rate limiter (HTTP 503 when offline in prod)</li>
              <li>- Declarative config/thresholds.yaml &amp; config/model_pricing.yaml</li>
            </ul>
          </div>

          <div className="lg:col-span-7">
            <ProductFrame
              src="/images/product/projects-keys.png"
              alt="VERITAS project selector and scoped expiring API keys management screen"
              width={1280}
              height={750}
              label="PLATFORM / PROJECT KEYS"
            />
          </div>
        </div>
      </EditorialSection>

      <ConversionBand />
    </>
  );
}
