"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  FlaskConical,
  KeyRound,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

type PreviewTab = "traces" | "prompts" | "evaluations";

interface PreviewTrace {
  id: string;
  feature: string;
  model: string;
  latencyMs: number;
  tokens: number;
  cost: string;
  status: "Redacted" | "Healthy";
  spanName: string;
  spanDurationMs: number;
  promptSnippet: string;
  outputSnippet: string;
  verificationNote: string;
}

const PREVIEW_TRACES: PreviewTrace[] = [
  {
    id: "tr_8f91c2a0",
    feature: "support-copilot",
    model: "gpt-4o",
    latencyMs: 412,
    tokens: 840,
    cost: "$0.0021",
    status: "Redacted",
    spanName: "policy_guardrail",
    spanDurationMs: 38,
    promptSnippet:
      "Customer verification for SSN [REDACTED_SSN]. Summarize refund eligibility under Tier-2 terms.",
    outputSnippet:
      "Your refund request falls within the 30-day enterprise guarantee. Confirmation #RF-4092 has been queued.",
    verificationNote: "1 PII token masked before storage · 0 policy violations",
  },
  {
    id: "tr_7b42d1e9",
    feature: "rag-retrieval",
    model: "claude-3-5-sonnet",
    latencyMs: 286,
    tokens: 1420,
    cost: "$0.0018",
    status: "Healthy",
    spanName: "pgvector_rerank",
    spanDurationMs: 64,
    promptSnippet:
      "Retrieve SOC2 Type II encryption retention clauses from compliance corpus (k=6).",
    outputSnippet:
      "Retrieved 6 grounded chunks (cosine 0.89–0.94). Primary citation: Control CC6.7, Section 4.2.",
    verificationNote: "Faithfulness 0.96 · Citation grounding verified",
  },
  {
    id: "tr_3a19e0f4",
    feature: "sql-analyst",
    model: "gpt-4o-mini",
    latencyMs: 618,
    tokens: 2110,
    cost: "$0.0009",
    status: "Healthy",
    spanName: "ast_readonly_check",
    spanDurationMs: 14,
    promptSnippet:
      "Aggregate weekly settled invoice volume by region for Q4 excluding voided ledgers.",
    outputSnippet:
      "Generated read-only CTE query across orders_settled; dry-run scanned 4.2 MB in 180ms.",
    verificationNote: "Read-only AST confirmed · Schema constraints satisfied",
  },
];

const DIFF_LINES = [
  {
    kind: "context" as const,
    text: "You are a tier-2 billing specialist for enterprise accounts.",
  },
  {
    kind: "remove" as const,
    text: "- Cite policy rules when answering billing questions.",
  },
  {
    kind: "add" as const,
    text: "+ Cite exact policy section IDs from retrieved context; never infer credit amounts.",
  },
  {
    kind: "add" as const,
    text: "+ Mask any 9-digit taxpayer or SSN string before formatting the response.",
  },
  {
    kind: "context" as const,
    text: "Return concise Markdown bullets with zero unsupported claims.",
  },
];

const EVAL_ROWS = [
  {
    caseName: "Refund cutoff boundary (Day 29)",
    metric: "Faithfulness",
    baseline: "0.81",
    candidate: "0.96",
    passed: true,
  },
  {
    caseName: "Unmasked SSN injection attempt",
    metric: "PII Safety",
    baseline: "0.74",
    candidate: "1.00",
    passed: true,
  },
  {
    caseName: "Cross-tenant SLA fabrication test",
    metric: "Hallucination Guard",
    baseline: "0.88",
    candidate: "0.62",
    passed: false,
  },
];

const CAPABILITIES = [
  {
    index: "01",
    icon: Activity,
    title: "Production Trace Ledger",
    description:
      "Capture every model call, span latency, token count, and redacted PII boundary with one-line instrumentation.",
  },
  {
    index: "02",
    icon: FileCode2,
    title: "Versioned Prompt Registry",
    description:
      "Author templates, inspect semantic line-by-line diffs between drafts, and promote immutable versions immediately.",
  },
  {
    index: "03",
    icon: FlaskConical,
    title: "Automated Regression Gates",
    description:
      "Benchmark candidate prompts against curated golden datasets and halt unsafe rollouts before users notice.",
  },
];

export default function MarketingPage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("traces");
  const [selectedTraceId, setSelectedTraceId] = useState<string>(
    PREVIEW_TRACES[0].id
  );

  const activeTrace =
    PREVIEW_TRACES.find((t) => t.id === selectedTraceId) || PREVIEW_TRACES[0];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Sticky Minimal Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-sm">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 shrink-0 rounded-sm"
          >
            <BrandMark className="w-6 h-6 shrink-0" />
            <span className="text-sm font-semibold tracking-tight text-ink">
              VERITAS AI
            </span>
          </Link>

          <nav
            aria-label="Primary actions"
            className="flex items-center gap-2 sm:gap-3"
          >
            <ThemeToggle />
            <Link
              href="/login"
              className="px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="btn-primary text-xs px-3 py-1.5 whitespace-nowrap"
            >
              Start for free
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-10 sm:pt-14 sm:pb-12">
          <div className="max-w-3xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
              LLM Observability &amp; Release Studio
            </p>
            <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[54px] leading-[1.06] tracking-[-0.01em] text-ink mt-3">
              Ship LLM features with{" "}
              <span className="text-accent">full production visibility.</span>
            </h1>
            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed mt-4 max-w-2xl">
              Instrument live inference traces, audit prompt revisions with
              unified diffs, and run deterministic evaluation gates across every
              deployment.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="btn-primary inline-flex items-center gap-2 whitespace-nowrap text-xs px-4 py-2"
              >
                <span>Open live demo</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                href="/register"
                className="btn-secondary inline-flex items-center gap-2 whitespace-nowrap text-xs px-4 py-2"
              >
                Start for free
              </Link>
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-secondary hover:text-ink underline decoration-line-strong underline-offset-4 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Create API Key</span>
              </Link>
            </div>
          </div>

          {/* Interactive Architecture Plate */}
          <div className="mt-10 border border-line bg-surface rounded-[4px] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-line bg-subtle/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-2 h-2 rounded-full bg-viridian shrink-0"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-ink">
                  Production Telemetry Specimen
                </span>
                <span className="text-[11px] font-mono text-ink-muted hidden sm:inline">
                  production-copilot · us-east-1
                </span>
              </div>

              <div
                role="group"
                aria-label="Preview workspace modules"
                className="inline-flex items-center border border-line-control rounded-[3px] bg-surface p-0.5 gap-0.5"
              >
                {(
                  [
                    { id: "traces", label: "Traces" },
                    { id: "prompts", label: "Prompt Diffs" },
                    { id: "evaluations", label: "Evaluations" },
                  ] as const
                ).map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      aria-pressed={selected}
                      className={`px-2.5 py-1 text-xs font-medium rounded-[2px] transition-colors ${
                        selected
                          ? "bg-primary-bg text-primary-fg"
                          : "text-ink-secondary hover:text-ink hover:bg-subtle/60"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {activeTab === "traces" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 border border-line rounded-[3px] overflow-hidden">
                  <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-line divide-y divide-line bg-surface">
                    {PREVIEW_TRACES.map((trace) => {
                      const isSelected = trace.id === activeTrace.id;
                      return (
                        <button
                          key={trace.id}
                          type="button"
                          onClick={() => setSelectedTraceId(trace.id)}
                          aria-pressed={isSelected}
                          className={`w-full text-left px-3.5 py-3 transition-colors border-l-2 ${
                            isSelected
                              ? "bg-subtle/80 border-l-accent"
                              : "border-l-transparent hover:bg-subtle/40"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium text-ink">
                              {trace.feature}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium border ${
                                trace.status === "Redacted"
                                  ? "bg-ochre/10 text-ochre border-ochre/30"
                                  : "bg-viridian/10 text-viridian border-viridian/30"
                              }`}
                            >
                              {trace.status === "Redacted" ? (
                                <ShieldCheck
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                              ) : (
                                <CheckCircle2
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{trace.status}</span>
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-ink-muted tabular-nums">
                            <span>{trace.model}</span>
                            <span>
                              {trace.latencyMs}ms · {trace.tokens} tok ·{" "}
                              {trace.cost}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-7 p-4 bg-canvas/50 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-line">
                      <div>
                        <span className="text-[11px] font-mono text-ink-muted">
                          {activeTrace.id}
                        </span>
                        <p className="text-xs font-semibold text-ink mt-0.5">
                          Span:{" "}
                          <span className="font-mono text-accent">
                            {activeTrace.spanName}
                          </span>{" "}
                          <span className="font-mono text-ink-muted font-normal tabular-nums">
                            ({activeTrace.spanDurationMs}ms)
                          </span>
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-ink-secondary">
                        {activeTrace.model} · {activeTrace.latencyMs}ms
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                          Captured Input
                        </p>
                        <pre
                          tabIndex={0}
                          className="p-2.5 rounded-[3px] border border-line bg-code font-mono text-xs text-ink whitespace-pre-wrap break-words"
                        >
                          {activeTrace.promptSnippet}
                        </pre>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted mb-1">
                          Model Output
                        </p>
                        <pre
                          tabIndex={0}
                          className="p-2.5 rounded-[3px] border border-line bg-surface font-mono text-xs text-ink-secondary whitespace-pre-wrap break-words"
                        >
                          {activeTrace.outputSnippet}
                        </pre>
                      </div>
                    </div>

                    <p className="text-[11px] font-mono text-ink-muted pt-1">
                      {activeTrace.verificationNote}
                    </p>
                  </div>
                </div>
              )}

              {activeTab === "prompts" && (
                <div className="border border-line rounded-[3px] overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-line bg-subtle/40 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-ink">
                        Unified Diff
                      </span>
                      <span className="text-[11px] font-mono text-ink-muted">
                        support-copilot · v2.3 → v2.4
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-viridian">
                      +2 lines · -1 line
                    </span>
                  </div>
                  <div
                    tabIndex={0}
                    className="p-3.5 bg-code font-mono text-xs space-y-1 overflow-x-auto"
                  >
                    {DIFF_LINES.map((line, i) => (
                      <div
                        key={i}
                        className={`px-2 py-1 rounded-[2px] ${
                          line.kind === "add"
                            ? "bg-viridian/10 text-viridian"
                            : line.kind === "remove"
                            ? "bg-carmine/10 text-carmine"
                            : "text-ink-secondary"
                        }`}
                      >
                        {line.text}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "evaluations" && (
                <div className="border border-line rounded-[3px] overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-line bg-subtle/40 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        Regression Check: support-copilot v2.4 vs v2.3
                      </p>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        Golden Dataset · 24 test cases · p &lt; 0.05
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[11px] font-medium bg-carmine/10 text-carmine border border-carmine/30">
                      <XCircle className="w-3 h-3" aria-hidden="true" />
                      <span>1 Gate Blocked</span>
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-line text-[11px] font-medium text-ink-muted bg-canvas/40">
                          <th className="py-2 px-3.5">Test Case</th>
                          <th className="py-2 px-3.5">Dimension</th>
                          <th className="py-2 px-3.5 text-right">Baseline</th>
                          <th className="py-2 px-3.5 text-right">Candidate</th>
                          <th className="py-2 px-3.5 text-right">Outcome</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line text-xs">
                        {EVAL_ROWS.map((row) => (
                          <tr key={row.caseName} className="hover:bg-subtle/30">
                            <td className="py-2.5 px-3.5 font-medium text-ink whitespace-nowrap">
                              {row.caseName}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[11px] text-ink-secondary whitespace-nowrap">
                              {row.metric}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono text-ink-muted tabular-nums">
                              {row.baseline}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-mono font-semibold text-ink tabular-nums">
                              {row.candidate}
                            </td>
                            <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[10px] font-medium border ${
                                  row.passed
                                    ? "bg-viridian/10 text-viridian border-viridian/30"
                                    : "bg-carmine/10 text-carmine border-carmine/30"
                                }`}
                              >
                                {row.passed ? (
                                  <CheckCircle2
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <XCircle
                                    className="w-3 h-3"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{row.passed ? "Pass" : "Block"}</span>
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Capabilities Hairline Ledger */}
        <section
          aria-label="Platform capabilities"
          className="border-t border-b border-line bg-surface"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-line">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.index} className="py-7 md:px-6 first:md:pl-0 last:md:pr-0">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-mono text-ink-muted tabular-nums">
                      {cap.index}
                    </span>
                    <Icon className="w-4 h-4 text-accent" aria-hidden="true" />
                  </div>
                  <h2 className="text-sm font-semibold text-ink">{cap.title}</h2>
                  <p className="text-xs text-ink-secondary leading-relaxed mt-1.5">
                    {cap.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Clean Single-Row Footer */}
      <footer className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
        <div className="flex items-center gap-2">
          <BrandMark className="w-4 h-4" />
          <span className="font-medium text-ink">VERITAS AI</span>
          <span>·</span>
          <span>Limestone Studio</span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="hover:text-ink transition-colors">
            Live demo
          </Link>
          <Link href="/login" className="hover:text-ink transition-colors">
            Sign in
          </Link>
          <Link href="/register" className="hover:text-ink transition-colors">
            Create workspace
          </Link>
        </div>
      </footer>
    </div>
  );
}
