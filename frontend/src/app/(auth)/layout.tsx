import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const studioPillars = [
  {
    index: "01",
    title: "Execution Traces",
    detail:
      "Inspect per-request latency, token accounting, and automatic PII redaction across spans.",
  },
  {
    index: "02",
    title: "Versioned Prompts",
    detail:
      "Review line-by-line diffs and promote production prompt templates without code deploys.",
  },
  {
    index: "03",
    title: "Regression Gates",
    detail:
      "Evaluate candidate prompts against curated golden datasets before customer traffic hits.",
  },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-canvas text-ink grid grid-cols-1 lg:grid-cols-12">
      {/* Left Specimen Panel */}
      <aside className="lg:col-span-5 bg-subtle border-b lg:border-b-0 lg:border-r border-line p-6 sm:p-10 lg:p-12 flex flex-col justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 focus-visible:outline-none rounded-sm"
          >
            <BrandMark className="w-6 h-6 shrink-0" />
            <span className="text-sm font-semibold tracking-tight text-ink">
              VERITAS AI
            </span>
          </Link>

          <div className="mt-10 lg:mt-14 max-w-md">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
              LLM Telemetry & Evaluation Studio
            </p>
            <h1 className="font-serif font-normal text-3xl sm:text-4xl leading-[1.1] tracking-[-0.02em] text-ink mt-2">
              Deterministic engineering for non-deterministic systems.
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed mt-3">
              Unified instrumentation from first development trace through
              audited production rollout.
            </p>
          </div>

          <dl className="mt-8 border-t border-b border-line divide-y divide-line max-w-md">
            {studioPillars.map((item) => (
              <div key={item.index} className="py-3.5 flex gap-3.5">
                <dt className="text-[11px] font-mono text-ink-muted shrink-0 pt-0.5 tabular-nums">
                  {item.index}
                </dt>
                <dd className="min-w-0">
                  <p className="text-xs font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">
                    {item.detail}
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-8 pt-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Return to overview</span>
          </Link>
        </div>
      </aside>

      {/* Right Authentication Column */}
      <main className="lg:col-span-7 bg-surface flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono text-ink-muted">
            Workspace Access
          </span>
          <ThemeToggle />
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="h-[2px] w-14 bg-accent mb-6" aria-hidden="true" />
          {children}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
          <span>Project-isolated API keys</span>
          <span>TLS encrypted session</span>
        </div>
      </main>
    </div>
  );
}
