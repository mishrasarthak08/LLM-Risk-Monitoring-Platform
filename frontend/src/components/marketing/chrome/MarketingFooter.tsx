import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { FOOTER_COLUMNS } from "@/data/marketing/site-content";
import { GITHUB_REPO_URL } from "@/lib/site";

export function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-surface text-ink">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Colophon */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-6">
            <div>
              <Link href="/" className="inline-flex items-center gap-2.5">
                <BrandMark className="w-6 h-6 shrink-0" />
                <span className="text-[13px] font-semibold tracking-[0.08em] text-ink">
                  VERITAS AI
                </span>
              </Link>
              <p className="mt-4 text-sm text-ink-secondary leading-relaxed max-w-sm">
                Metrology-grade observability, immutable prompt revision control,
                and statistical CI regression gating for production LLM systems.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.08em] text-ink-muted">
                <span className="px-2 py-1 border border-line bg-canvas rounded-[2px]">
                  MIT Open Source
                </span>
                <span className="px-2 py-1 border border-line bg-canvas rounded-[2px]">
                  Postgres RLS
                </span>
                <span className="px-2 py-1 border border-line bg-canvas rounded-[2px]">
                  SR 11-7 Aligned
                </span>
              </div>
            </div>

            <div className="text-xs text-ink-muted">
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink-secondary hover:text-accent transition-colors"
              >
                <span>mishrasarthak08/LLM-Risk-Monitoring-Platform</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* 4 Structured Link Columns */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title}>
                <h2 className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted mb-3.5">
                  {col.title}
                </h2>
                <ul className="space-y-2.5">
                  {col.links.map((link) => {
                    const isExternal = "external" in link && link.external;
                    return (
                      <li key={link.label}>
                        {isExternal ? (
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs sm:text-[13px] text-ink-secondary hover:text-ink transition-colors"
                          >
                            <span>{link.label}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <Link
                            href={link.href}
                            className="text-xs sm:text-[13px] text-ink-secondary hover:text-ink transition-colors"
                          >
                            {link.label}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Legal / Posture Hairline */}
        <div className="mt-12 pt-6 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-muted">
          <p>
            VERITAS AI · Self-hosted MIT distribution &amp; enterprise risk governance workspace.
          </p>
          <p className="font-mono text-[11px]">
            Security disclosures &amp; Stage 3 roadmap documented on{" "}
            <Link href="/security" className="text-accent hover:underline">
              /security
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
