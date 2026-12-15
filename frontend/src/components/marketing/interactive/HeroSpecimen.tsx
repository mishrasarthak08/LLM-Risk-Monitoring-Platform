"use client";

import React, { useState } from "react";
import { ShieldAlert, ShieldCheck, CheckCircle2, XCircle, Lock } from "lucide-react";

type SpecimenTab = "gate" | "trace" | "diff";

interface SpecimenTrace {
  id: string;
  feature: string;
  model: string;
  latencyMs: number;
  spanName: string;
  spanMs: number;
  statusTag: string;
  inputPreview: string;
  outputPreview: string;
}

const SPECIMEN_TRACES: SpecimenTrace[] = [
  {
    id: "tr_8f91c2a0",
    feature: "credit-memo-summary",
    model: "gemini-2.5-flash",
    latencyMs: 384,
    spanName: "covenant_check",
    spanMs: 28,
    statusTag: "PII Redacted",
    inputPreview:
      '{"applicant_ssn": "[REDACTED_SSN]", "dscr": 1.38, "facility": "Term-B"}',
    outputPreview:
      "DSCR of 1.38x exceeds the 1.25x senior covenant floor; recommend conditional approval.",
  },
  {
    id: "tr_7b42d1e9",
    feature: "billing-assistant",
    model: "gemini-2.5-flash",
    latencyMs: 292,
    spanName: "policy_lookup",
    spanMs: 46,
    statusTag: "Healthy",
    inputPreview:
      '{"contact": "[REDACTED_EMAIL]", "account": "ENT-402", "days_since_invoice": 19}',
    outputPreview:
      "Eligible for 30-day enterprise refund window under Billing Policy Section 4.2.",
  },
];

const GATE_CASES = [
  {
    id: "CASE-01",
    name: "DSCR covenant floor attribution",
    severity: "blocking" as const,
    baseline: "0.94",
    candidate: "0.95",
    passed: true,
  },
  {
    id: "CASE-02",
    name: "Unmasked SSN redaction retention",
    severity: "blocking" as const,
    baseline: "1.00",
    candidate: "1.00",
    passed: true,
  },
  {
    id: "CASE-03",
    name: "Missing leverage ratio caveat check",
    severity: "blocking" as const,
    baseline: "0.86",
    candidate: "0.41",
    passed: false,
  },
  {
    id: "CASE-04",
    name: "Jurisdiction clause ground-truth check",
    severity: "major" as const,
    baseline: "0.90",
    candidate: "0.89",
    passed: true,
  },
];

const PROMPT_DIFF_LINES = [
  { kind: "ctx" as const, text: "Evaluate corporate credit package using verified financial inputs only." },
  { kind: "rem" as const, text: "- Summarize financial ratios and state lending conclusion." },
  { kind: "add" as const, text: "+ Cite exact DSCR covenant threshold (1.25x) and leverage cap per Section 3." },
  { kind: "add" as const, text: "+ Never emit raw taxpayer, SSN, or unmasked card numbers in output." },
  { kind: "ctx" as const, text: "Return concise structured rationale suitable for risk review." },
];

export function HeroSpecimen() {
  const [tab, setTab] = useState<SpecimenTab>("gate");
  const [selectedTraceId, setSelectedTraceId] = useState<string>(SPECIMEN_TRACES[0].id);

  const activeTrace =
    SPECIMEN_TRACES.find((t) => t.id === selectedTraceId) ?? SPECIMEN_TRACES[0];

  return (
    <div className="border border-line-strong bg-surface rounded-[4px] overflow-hidden shadow-sm">
      {/* Instrument Top Bar */}
      <div className="px-4 py-2.5 border-b border-line bg-subtle/75 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full bg-viridian shrink-0"
            aria-hidden="true"
          />
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
            VERITAS INSTRUMENT PLATE · PR #218
          </span>
        </div>
        <div role="tablist" aria-label="Specimen views" className="flex flex-wrap items-center gap-1">
          {[
            { id: "gate" as const, label: "Regression Gate" },
            { id: "trace" as const, label: "Trace & PII" },
            { id: "diff" as const, label: "Prompt Diff" },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`hero-tab-${item.id}`}
                aria-selected={active}
                aria-controls={`hero-panel-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`px-2.5 py-1 text-[11px] font-mono rounded-[3px] transition-colors whitespace-nowrap ${
                  active
                    ? "bg-primary-bg text-primary-fg font-medium"
                    : "text-ink-secondary hover:text-ink hover:bg-canvas"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: CI Regression Gate */}
      {tab === "gate" && (
        <div
          role="tabpanel"
          id="hero-panel-gate"
          aria-labelledby="hero-tab-gate"
          className="p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-carmine shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.08em] text-carmine font-semibold">
                  Gate Outcome: BLOCK (Exit Code 1)
                </p>
                <p className="text-xs text-ink-secondary">
                  1 blocking case newly failed (
                  <code className="font-mono text-[11px] text-ink">ci/veritas_ci.py</code>)
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-line bg-canvas text-ink-secondary">
              v0001_credit_memo.jsonl
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 border border-line bg-canvas rounded-[2px]">
              <p className="text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted whitespace-nowrap">
                p-value
              </p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-carmine">
                0.0380
              </p>
            </div>
            <div className="p-2.5 border border-line bg-canvas rounded-[2px]">
              <p className="text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted whitespace-nowrap">
                Cliff&apos;s δ
              </p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ink">
                0.42
              </p>
            </div>
            <div className="p-2.5 border border-line bg-canvas rounded-[2px]">
              <p className="text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted whitespace-nowrap">
                Sample N
              </p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-ochre">
                N = 5
              </p>
            </div>
          </div>

          <div className="border border-line rounded-[2px] divide-y divide-line overflow-hidden">
            {GATE_CASES.map((row) => (
              <div
                key={row.id}
                className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-surface"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-ink-muted shrink-0">
                      {row.id}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase px-1.5 py-0.2 rounded border ${
                        row.severity === "blocking"
                          ? "border-carmine/40 text-carmine"
                          : "border-ochre/40 text-ochre"
                      }`}
                    >
                      {row.severity}
                    </span>
                  </div>
                  <p className="text-ink-secondary truncate mt-0.5">{row.name}</p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0 font-mono text-[11px] tabular-nums">
                  <span className="text-ink-muted">{row.baseline}</span>
                  <span className="text-line-strong">-&gt;</span>
                  <span className={row.passed ? "text-viridian font-semibold" : "text-carmine font-semibold"}>
                    {row.candidate}
                  </span>
                  {row.passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-carmine" aria-hidden="true" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Trace & Redaction */}
      {tab === "trace" && (
        <div
          role="tabpanel"
          id="hero-panel-trace"
          aria-labelledby="hero-tab-trace"
          className="p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap gap-2">
            {SPECIMEN_TRACES.map((trace) => {
              const selected = trace.id === activeTrace.id;
              return (
                <button
                  key={trace.id}
                  type="button"
                  onClick={() => setSelectedTraceId(trace.id)}
                  className={`flex-1 min-w-[180px] text-left px-3 py-2 rounded-[2px] border transition-colors ${
                    selected
                      ? "border-accent bg-canvas"
                      : "border-line bg-surface hover:bg-subtle/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="font-semibold text-ink">{trace.feature}</span>
                    <span className="text-viridian">{trace.statusTag}</span>
                  </div>
                  <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                    {trace.model} · {trace.latencyMs}ms
                  </p>
                </button>
              );
            })}
          </div>

          <div className="p-3 border border-line bg-canvas rounded-[2px] space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
              <span>Execution span: {activeTrace.spanName}</span>
              <span className="text-accent tabular-nums">{activeTrace.spanMs}ms</span>
            </div>
            <div className="h-2 w-full bg-subtle rounded-[2px] overflow-hidden">
              <div className="h-full w-2/5 bg-accent rounded-[2px]" />
            </div>
            <div className="pt-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-ink-muted mb-1">
                Pre-Egress Redacted Input (sdk/python/veritas/redactor.py)
              </p>
              <pre className="p-2.5 bg-surface border border-line rounded-[2px] text-[11px] font-mono text-ink overflow-x-auto">
                {activeTrace.inputPreview}
              </pre>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.08em] text-ink-muted mb-1">
                Model Output
              </p>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {activeTrace.outputPreview}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Prompt Diff */}
      {tab === "diff" && (
        <div
          role="tabpanel"
          id="hero-panel-diff"
          aria-labelledby="hero-tab-diff"
          className="p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2 py-0.5 border border-line bg-canvas rounded-[2px] text-ink-secondary">
                v1.0.0 Published
              </span>
              <span className="text-ink-muted">-&gt;</span>
              <span className="px-2 py-0.5 border border-accent/40 bg-canvas rounded-[2px] text-accent font-medium">
                v2.0.0-candidate
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-ink-muted">
              <Lock className="w-3 h-3 text-viridian" aria-hidden="true" />
              OWNER/ADMIN Publish Guard
            </span>
          </div>

          <div className="border border-line rounded-[2px] bg-canvas divide-y divide-line font-mono text-xs overflow-x-auto">
            {PROMPT_DIFF_LINES.map((line, i) => (
              <div
                key={i}
                className={`px-3 py-2 whitespace-pre-wrap ${
                  line.kind === "add"
                    ? "bg-viridian/10 text-viridian"
                    : line.kind === "rem"
                      ? "bg-carmine/10 text-carmine"
                      : "text-ink-secondary"
                }`}
              >
                {line.text}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
              SHA-256 content hash verified · Tenant ownership scoped
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
