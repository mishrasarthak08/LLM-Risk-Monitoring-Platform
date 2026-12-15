import React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowRight, Check } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { EditorialSection } from "@/components/marketing/shared/EditorialSection";
import { SectionHeader } from "@/components/marketing/shared/SectionHeader";
import { FaqAccordion, type FaqItem } from "@/components/marketing/interactive/FaqAccordion";
import { createMarketingMetadata } from "@/data/marketing/site-content";

export const metadata = createMarketingMetadata({
  title: "Pricing & Deployment — MIT Open-Source vs Enterprise Quote",
  description:
    "Self-host the complete VERITAS AI platform under the MIT license, or engage our engineering team for dedicated commercial deployments and SR 11-7 onboarding.",
  path: "/pricing",
});

const PRICING_FAQS: FaqItem[] = [
  {
    question: "Why does VERITAS not list fixed per-seat SaaS tiers?",
    answer:
      "VERITAS AI is built around open-source self-hosting first. Regulated AI teams typically require VPC isolation, custom PostgreSQL topologies, and deterministic retention policies rather than shared multi-tenant billing plans. Commercial agreements are scoped directly around deployment requirements.",
  },
  {
    question: "What is included in the MIT Open-Source distribution?",
    answer:
      "The full FastAPI backend, Alembic schema migrations (including PostgreSQL FORCE ROW LEVEL SECURITY), Python and TypeScript SDKs, ci/veritas_ci.py gate runner, Next.js 16 console, Docker Compose stack, and Render/Vercel deployment templates.",
  },
  {
    question: "What LLM API costs are required to run VERITAS?",
    answer:
      "Trace ingestion and deterministic assertion gates incur zero external LLM costs. Automated LLM-as-judge evaluations run cleanly offline with SimulatedProvider at $0 or invoke your configured Google Gemini key (gemini-2.5-flash).",
  },
];

const SELF_HOST_STACK = [
  {
    component: "Relational Store",
    requirement: "PostgreSQL 15+ (with veritas_app NOBYPASSRLS role)",
    manifest: "docker-compose.yml / render.yaml",
  },
  {
    component: "Rate Limit & Queue",
    requirement: "Redis 7+ & Celery worker process",
    manifest: "docker-compose.yml",
  },
  {
    component: "API Gateway",
    requirement: "FastAPI backend + Alembic head migration",
    manifest: "Dockerfile",
  },
  {
    component: "Web Console & Marketing",
    requirement: "Next.js 16 App Router (Standalone or Vercel)",
    manifest: "frontend/Dockerfile / vercel.json",
  },
];

export default async function PricingPage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: PRICING_FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <section className="bg-canvas text-ink border-b border-line">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20">
          <Breadcrumb items={[{ label: "Pricing" }]} />
          <div className="max-w-3xl space-y-4">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              DEPLOYMENT &amp; LICENSING
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.025em] text-ink">
              Open-source transparency. Enterprise support{" "}
              <em className="italic text-accent">when governance scales.</em>
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              Run the complete VERITAS codebase inside your own cloud with zero software
              licensing fees, or work directly with our engineers on dedicated deployment
              architecture and commercial SLAs.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Track 1: MIT Open-Source */}
            <div className="border border-line bg-surface rounded-[4px] p-6 sm:p-8 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-viridian font-semibold">
                    MIT OPEN SOURCE
                  </span>
                  <span className="font-mono text-xs px-2.5 py-0.5 border border-line bg-canvas rounded-[2px] text-ink">
                    Self-Hosted
                  </span>
                </div>

                <div>
                  <h2 className="font-serif font-normal text-3xl text-ink">
                    Community &amp; Self-Hosted
                  </h2>
                  <p className="mt-2 font-mono text-2xl font-semibold text-ink">
                    $0 software license
                  </p>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                    Deploy the full stack inside your Docker, Render, or Kubernetes
                    infrastructure directly from source.
                  </p>
                </div>

                <ul className="space-y-2.5 border-t border-line pt-5 text-sm text-ink-secondary">
                  {[
                    "Full Python & TypeScript pre-egress redaction SDKs",
                    "PostgreSQL FORCE ROW LEVEL SECURITY & SHA-256 audit chain",
                    "Immutable prompt registry, diffs & GitHub Actions CI gates",
                    "Unlimited projects, traces, and datasets under your compute",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-viridian shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-3 pt-4 border-t border-line">
                <Link href="/register" className="btn-primary text-xs sm:text-sm px-4 py-2.5">
                  <span>Create Free Workspace</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/docs#self-hosting" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                  View Self-Hosting Docs
                </Link>
              </div>
            </div>

            {/* Track 2: Enterprise Commercial */}
            <div className="inkwell-band border border-line-strong rounded-[4px] p-6 sm:p-8 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent font-semibold">
                    COMMERCIAL &amp; GOVERNANCE
                  </span>
                  <span className="font-mono text-xs px-2.5 py-0.5 border border-line bg-surface rounded-[2px] text-ink">
                    VPC / Dedicated
                  </span>
                </div>

                <div>
                  <h2 className="font-serif font-normal text-3xl text-ink">
                    Enterprise Deployment
                  </h2>
                  <p className="mt-2 font-mono text-2xl font-semibold text-ink">
                    Custom Quote
                  </p>
                  <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
                    Designed for risk-sensitive engineering teams requiring structured
                    architecture review, SR 11-7 onboarding, and priority commercial support.
                  </p>
                </div>

                <ul className="space-y-2.5 border-t border-line pt-5 text-sm text-ink-secondary">
                  {[
                    "Dedicated architecture walkthrough & VPC sizing assistance",
                    "Federal Reserve SR 11-7 control mapping & validation onboarding",
                    "Custom CI gate rubrics & baseline golden corpus structuring",
                    "Commercial support SLA and Stage 3 prioritization input",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-3 pt-4 border-t border-line">
                <Link
                  href="/contact?topic=enterprise-quote"
                  className="btn-primary text-xs sm:text-sm px-5 py-2.5"
                >
                  <span>Request Enterprise Quote</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link href="/security" className="btn-secondary text-xs sm:text-sm px-4 py-2.5">
                  Inspect Security Posture
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <EditorialSection tone="surface">
        <SectionHeader
          kicker="INFRASTRUCTURE PREREQUISITES"
          title="What you need to self-host VERITAS cleanly"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SELF_HOST_STACK.map((item) => (
            <div
              key={item.component}
              className="border border-line bg-canvas rounded-[4px] p-4 space-y-2"
            >
              <p className="text-[11px] font-mono uppercase text-accent">
                {item.manifest}
              </p>
              <h3 className="text-sm font-semibold text-ink">{item.component}</h3>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {item.requirement}
              </p>
            </div>
          ))}
        </div>
      </EditorialSection>

      <EditorialSection tone="canvas">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-4">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              COMMERCIAL FAQ
            </p>
            <h2 className="font-serif font-normal text-3xl text-ink mt-2">
              Clear licensing &amp; deployment terms
            </h2>
          </div>
          <div className="lg:col-span-8">
            <FaqAccordion items={PRICING_FAQS} />
          </div>
        </div>
      </EditorialSection>
    </>
  );
}
