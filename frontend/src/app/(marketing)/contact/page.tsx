import React, { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { Breadcrumb } from "@/components/marketing/chrome/Breadcrumb";
import { ContactForm } from "@/components/marketing/interactive/ContactForm";
import { createMarketingMetadata } from "@/data/marketing/site-content";
import { GITHUB_REPO_URL } from "@/lib/site";

export const metadata = createMarketingMetadata({
  title: "Contact — Book an Architecture Demo or Commercial Inquiry",
  description:
    "Connect with VERITAS engineering for live platform demonstrations, SR 11-7 governance reviews, or enterprise deployment scoping.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <section className="bg-canvas text-ink">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20 sm:pt-16 sm:pb-24">
        <Breadcrumb items={[{ label: "Contact" }]} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              ENGINEERING &amp; COMMERCIAL ACCESS
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl leading-[1.06] tracking-[-0.025em] text-ink">
              Talk directly with engineers who built the platform.
            </h1>
            <p className="text-base text-ink-secondary leading-relaxed">
              No scripted SDR detours. Share your architecture, provider mix, and release
              gate needs—we prepare concrete technical answers for every session.
            </p>

            <div className="border border-line bg-surface rounded-[4px] p-5 space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
                What we cover in walkthroughs
              </p>
              <ul className="space-y-2.5 text-xs sm:text-[13px] text-ink-secondary">
                {[
                  "Client-side SDK integration & pre-egress PII scrubbing rules",
                  "Setting up paired Wilcoxon CI gates against JSONL corpora",
                  "PostgreSQL FORCE ROW LEVEL SECURITY & audit hash verification",
                  "Self-hosted Docker / Render deployment or commercial SLA scoping",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-viridian shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-line pt-5 space-y-2 text-xs text-ink-secondary">
              <p className="font-mono uppercase tracking-[0.1em] text-[11px] text-ink-muted">
                Direct Open-Source Channels
              </p>
              <div className="flex flex-wrap gap-4">
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                >
                  <span>GitHub Repository</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <Link href="/docs" className="text-accent hover:underline">
                  Self-Hosting Docs
                </Link>
                <Link href="/security" className="text-accent hover:underline">
                  Security Architecture
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Suspense
              fallback={
                <div className="border border-line bg-surface rounded-[4px] p-8 text-sm text-ink-muted">
                  Loading intake form...
                </div>
              }
            >
              <ContactForm />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}
