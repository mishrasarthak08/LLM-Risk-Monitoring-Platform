"use client";

import React, { useState } from "react";
import { Lock, ShieldAlert, ShieldCheck } from "lucide-react";

type DiffMode = "unified" | "split";
type ActorRole = "OWNER" | "MEMBER";

const DIFF_ROWS = [
  {
    lineA: 1,
    lineB: 1,
    kind: "ctx" as const,
    oldText: "You are a commercial credit analyst preparing concise risk memos.",
    newText: "You are a commercial credit analyst preparing concise risk memos.",
  },
  {
    lineA: 2,
    lineB: null,
    kind: "rem" as const,
    oldText: "Summarize borrower coverage ratios and state if the facility appears safe.",
    newText: "",
  },
  {
    lineA: null,
    lineB: 2,
    kind: "add" as const,
    oldText: "",
    newText: "Verify whether DSCR >= 1.25x and Net Leverage <= 3.5x using retrieved financials only.",
  },
  {
    lineA: null,
    lineB: 3,
    kind: "add" as const,
    oldText: "",
    newText: "Explicitly flag missing covenant data rather than estimating unreported EBITDA adjustments.",
  },
  {
    lineA: 3,
    lineB: 4,
    kind: "ctx" as const,
    oldText: "Format findings cleanly with citations to verified document sections.",
    newText: "Format findings cleanly with citations to verified document sections.",
  },
];

export function PromptDiffLab() {
  const [mode, setMode] = useState<DiffMode>("split");
  const [role, setRole] = useState<ActorRole>("OWNER");

  return (
    <div className="border border-line-strong bg-surface rounded-[4px] overflow-hidden">
      <div className="px-4 py-3 border-b border-line bg-subtle/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-2 py-0.5 border border-line bg-canvas rounded-[2px] text-ink">
            credit_memo_v1 (sha256:9f4c...1a8b)
          </span>
          <span className="text-ink-muted">vs</span>
          <span className="px-2 py-0.5 border border-accent/40 bg-canvas rounded-[2px] text-accent font-medium">
            v2-covenant-hardening
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-line bg-canvas p-0.5">
            {(["split", "unified"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`px-2.5 py-1 text-[11px] font-mono uppercase rounded-[2px] transition-colors ${
                  mode === m
                    ? "bg-primary-bg text-primary-fg font-medium"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded border border-line bg-canvas p-0.5">
            {(["OWNER", "MEMBER"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                aria-pressed={role === r}
                className={`px-2.5 py-1 text-[11px] font-mono rounded-[2px] transition-colors ${
                  role === r
                    ? "bg-primary-bg text-primary-fg font-medium"
                    : "text-ink-secondary hover:text-ink"
                }`}
              >
                Role: {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {mode === "unified" ? (
        <div className="divide-y divide-line font-mono text-xs bg-canvas">
          {DIFF_ROWS.map((row, idx) => (
            <div
              key={idx}
              className={`px-4 py-2.5 flex gap-3 ${
                row.kind === "add"
                  ? "bg-viridian/10 text-viridian"
                  : row.kind === "rem"
                    ? "bg-carmine/10 text-carmine"
                    : "text-ink-secondary"
              }`}
            >
              <span className="w-5 shrink-0 text-ink-muted select-none">
                {row.kind === "add" ? "+" : row.kind === "rem" ? "-" : " "}
              </span>
              <span className="whitespace-pre-wrap break-words">
                {row.kind === "rem" ? row.oldText : row.newText}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-line bg-canvas font-mono text-xs">
          <div className="divide-y divide-line">
            <div className="px-3.5 py-2 bg-subtle/50 text-[10px] uppercase tracking-[0.1em] text-ink-muted">
              Baseline · Published v1.0.0
            </div>
            {DIFF_ROWS.filter((r) => r.lineA !== null).map((row) => (
              <div
                key={`left-${row.lineA}`}
                className={`px-3.5 py-2.5 flex gap-2.5 ${
                  row.kind === "rem" ? "bg-carmine/10 text-carmine" : "text-ink-secondary"
                }`}
              >
                <span className="w-5 text-ink-muted shrink-0">{row.lineA}</span>
                <span>{row.oldText}</span>
              </div>
            ))}
          </div>

          <div className="divide-y divide-line">
            <div className="px-3.5 py-2 bg-subtle/50 text-[10px] uppercase tracking-[0.1em] text-accent">
              Candidate · v2.0.0-covenant-hardening
            </div>
            {DIFF_ROWS.filter((r) => r.lineB !== null).map((row) => (
              <div
                key={`right-${row.lineB}`}
                className={`px-3.5 py-2.5 flex gap-2.5 ${
                  row.kind === "add" ? "bg-viridian/10 text-viridian" : "text-ink-secondary"
                }`}
              >
                <span className="w-5 text-ink-muted shrink-0">{row.lineB}</span>
                <span>{row.newText}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Server RBAC Simulation Footer */}
      <div className="px-4 py-3 border-t border-line bg-surface flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          {role === "OWNER" ? (
            <>
              <ShieldCheck className="w-4 h-4 text-viridian shrink-0" aria-hidden="true" />
              <span className="text-ink-secondary">
                <strong>Allowed (HTTP 200):</strong> <code className="font-mono text-ink">OWNER</code> and <code className="font-mono text-ink">ADMIN</code> roles pass <code className="font-mono text-ink">require_roles</code> guard for immutable promotion once CI gates allow.
              </span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 text-carmine shrink-0" aria-hidden="true" />
              <span className="text-ink-secondary">
                <strong>Blocked (HTTP 403 Forbidden):</strong> <code className="font-mono text-ink">MEMBER</code> role can draft revisions and run evals, never mutate published production prompts.
              </span>
            </>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-ink-muted">
          <Lock className="w-3 h-3" aria-hidden="true" />
          Tenant-scoped prompts/diff
        </span>
      </div>
    </div>
  );
}
