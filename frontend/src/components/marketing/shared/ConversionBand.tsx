import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";

interface ConversionBandProps {
  kicker?: string;
  headline?: string;
  description?: string;
}

export function ConversionBand({
  kicker = "§ READY TO VERIFY",
  headline = "Instrument telemetry cleanly. Enforce releases with statistical certainty.",
  description = "Deploy the self-hosted MIT stack in minutes via Docker Compose, or work directly with VERITAS engineering on dedicated multi-tenant deployments.",
}: ConversionBandProps) {
  return (
    <section className="prussian-band border-t border-line">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-accent">
              {kicker}
            </p>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-[46px] leading-[1.08] tracking-[-0.02em] text-ink mt-3 max-w-3xl">
              {headline}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-ink-secondary leading-relaxed max-w-2xl">
              {description}
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-stretch gap-3">
            <Link
              href="/register"
              className="btn-primary text-xs sm:text-sm px-5 py-3 justify-center whitespace-nowrap"
            >
              <span>Create Free Workspace</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="btn-secondary text-xs sm:text-sm px-5 py-3 justify-center whitespace-nowrap"
            >
              Book Architecture Demo
            </Link>
            <Link
              href="/docs"
              className="inline-flex items-center justify-center gap-1.5 py-2 text-xs font-mono text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>Read Quickstart &amp; Docs</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
