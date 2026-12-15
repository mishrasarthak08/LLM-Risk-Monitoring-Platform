"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronDown } from "lucide-react";

type ResourceCategory = "All" | "Statistics" | "Security" | "SR 11-7" | "Telemetry";

interface ResourceBrief {
  id: string;
  category: Exclude<ResourceCategory, "All">;
  readTime: string;
  title: string;
  summary: string;
  relatedHref: string;
  relatedLabel: string;
  keyTakeaways: string[];
  body: string;
}

const BRIEFS: ResourceBrief[] = [
  {
    id: "wilcoxon-over-averages",
    category: "Statistics",
    readTime: "6 min engineering note",
    title: "Why arithmetic mean eval scores conceal tail compliance regressions",
    summary:
      "Averaging candidate scores across heterogeneous test prompts masks severe drops on blocking safety cases. Paired non-parametric tests expose directional degradation honestly.",
    relatedHref: "/product/ci-quality-gates",
    relatedLabel: "Open CI Gate Simulator",
    keyTakeaways: [
      "LLM evaluation scores rarely satisfy Gaussian normality assumptions across discrete rubrics.",
      "Paired two-sided Wilcoxon signed-rank tests measure within-case score shifts without normality constraints.",
      "Cliff's delta quantifies effect magnitude, while VERITAS surfaces power warnings below N = 10 cases.",
    ],
    body:
      "In backend/app/statistics/wilcoxon.py, VERITAS compares paired baseline vs. candidate vectors across your golden dataset. Rather than allowing a tiny boost on stylistic prompts to offset a compliance drop, ci/veritas_ci.py enforces hard severity vetoes (1 blocking regression or 3 major regressions exits with code 1) layered cleanly on top of statistical parity testing (p < 0.05 with negative mean delta).",
  },
  {
    id: "rls-connection-pooling",
    category: "Security",
    readTime: "7 min architecture brief",
    title: "Enforcing PostgreSQL FORCE ROW LEVEL SECURITY behind connection pools",
    summary:
      "Application WHERE filters fail on a single forgotten JOIN. Database-layer FORCE RLS paired with transaction-scoped SET LOCAL guarantees strict containment under pooled SQLAlchemy traffic.",
    relatedHref: "/security",
    relatedLabel: "Inspect Security Ledger",
    keyTakeaways: [
      "Restricted DB role veritas_app lacks SUPERUSER and BYPASSRLS privileges.",
      "Every FastAPI transaction binds tenant context via SET LOCAL so pooled connections never leak session variables across tenants.",
      "Verified under QueuePool(pool_size=1, max_overflow=0) cross-tenant matrices.",
    ],
    body:
      "Migration 0003_auth_lifecycle_and_rls enables and forces RLS policies with both USING and WITH CHECK expressions across projects, direct project_id tables, two-hop tables, and three-hop child records such as dataset_cases. Unset tenant context defaults strictly to deny-all.",
  },
  {
    id: "sr11-7-llm-evidence",
    category: "SR 11-7",
    readTime: "5 min governance guide",
    title: "Mapping Federal Reserve SR 11-7 / OCC 2011-12 expectations to LLM artifacts",
    summary:
      "Supervisory Guidance on Model Risk Management requires ongoing monitoring, outcomes analysis, and independent challenger validation—every pillar maps to deterministic VERITAS records.",
    relatedHref: "/solutions/enterprise",
    relatedLabel: "Explore Enterprise & SR 11-7",
    keyTakeaways: [
      "Outcomes analysis maps to versioned regression_case_results with documented criteria.",
      "Independent challenge pairs LLM judge scoring with human Cohen's kappa calibration.",
      "Change management relies on immutable prompt versions and explicit OWNER/ADMIN approval records.",
    ],
    body:
      "Rather than writing separate post-hoc spreadsheets for model risk committees, VERITAS binds evidence tables (run_traces, judge_scores, regression_runs, drift_events) into an append-only hash-chained model ledger exported in formula-safe CSV and JSON formats.",
  },
  {
    id: "pre-egress-redaction",
    category: "Telemetry",
    readTime: "4 min SDK note",
    title: "Stopping raw PII before HTTPS egress with Luhn & token scrubbing",
    summary:
      "Server-side scrubbing happens too late if unmasked SSNs or bearer keys cross external wires. VERITAS SDKs redact payloads directly inside client application memory.",
    relatedHref: "/product/observability",
    relatedLabel: "Try Live Redaction Sandbox",
    keyTakeaways: [
      "Detects SSNs, Luhn-validated 13–19 digit card sequences, emails, JWTs, Bearer headers, and vai_live_/sk- credentials.",
      "Walks nested dictionaries and lists safely with recursion depth capping (max depth 32).",
      "Zero third-party dependencies in the Python SDK reduce software supply-chain exposure.",
    ],
    body:
      "In sdk/python/veritas/redactor.py and sdk/typescript/src/index.ts, every logged input, output, span attribute, and captured error string passes through local sanitization rules prior to queue insertion. Non-loopback endpoints enforce HTTPS and block 3xx redirects so X-API-Key credentials cannot leak.",
  },
];

const CATEGORIES: ResourceCategory[] = [
  "All",
  "Statistics",
  "Security",
  "SR 11-7",
  "Telemetry",
];

export function ResourceLibrary() {
  const [selectedCategory, setSelectedCategory] = useState<ResourceCategory>("All");
  const [expandedId, setExpandedId] = useState<string | null>(BRIEFS[0].id);

  const visibleBriefs =
    selectedCategory === "All"
      ? BRIEFS
      : BRIEFS.filter((b) => b.category === selectedCategory);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              aria-pressed={active}
              className={`px-3.5 py-1.5 text-xs font-mono rounded-[3px] border transition-colors ${
                active
                  ? "bg-primary-bg text-primary-fg border-transparent"
                  : "bg-surface text-ink-secondary border-line hover:text-ink"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        {visibleBriefs.map((brief) => {
          const isOpen = expandedId === brief.id;
          return (
            <article
              key={brief.id}
              className="border border-line bg-surface rounded-[4px] overflow-hidden"
            >
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
                  <span className="uppercase tracking-[0.12em] text-accent">
                    {brief.category}
                  </span>
                  <span>{brief.readTime}</span>
                </div>

                <h2 className="font-serif font-normal text-2xl sm:text-[28px] text-ink mt-2 leading-tight">
                  {brief.title}
                </h2>
                <p className="mt-2.5 text-sm text-ink-secondary leading-relaxed max-w-3xl">
                  {brief.summary}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setExpandedId((prev) => (prev === brief.id ? null : brief.id))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-accent hover:underline"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isOpen ? "Hide technical brief" : "Read technical brief"}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <Link
                    href={brief.relatedHref}
                    className="inline-flex items-center gap-1 text-xs font-mono text-ink-secondary hover:text-ink"
                  >
                    <span>{brief.relatedLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {isOpen && (
                  <div className="mt-5 pt-5 border-t border-line bg-canvas/60 -mx-5 sm:-mx-6 -mb-5 sm:-mb-6 p-5 sm:p-6 space-y-4">
                    <ul className="space-y-2 text-xs sm:text-[13px] text-ink">
                      {brief.keyTakeaways.map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <span className="font-mono text-viridian font-semibold">-</span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      {brief.body}
                    </p>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
