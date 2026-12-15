"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";

export function RegressionGateSim() {
  const [blockingFailures, setBlockingFailures] = useState<number>(1);
  const [majorFailures, setMajorFailures] = useState<number>(1);
  const [pValue, setPValue] = useState<number>(0.038);
  const [meanDelta, setMeanDelta] = useState<number>(-0.08);
  const [sampleSize, setSampleSize] = useState<number>(12);

  let outcome: "BLOCKED" | "ALLOW WITH WARNING" | "ALLOW" = "ALLOW";
  let exitCode = 0;
  let reason =
    "All critical institutional covenants and statistical parity checks satisfied.";

  if (blockingFailures > 0) {
    outcome = "BLOCKED";
    exitCode = 1;
    reason = `${blockingFailures} blocking-severity test case(s) newly failed.`;
  } else if (majorFailures >= 3) {
    outcome = "BLOCKED";
    exitCode = 1;
    reason = `${majorFailures} major-severity test cases newly failed (threshold: 3).`;
  } else if (pValue < 0.05 && meanDelta < 0) {
    outcome = "ALLOW WITH WARNING";
    exitCode = 0;
    reason =
      "Statistically significant net score decline (Wilcoxon p < 0.05 & delta < 0), zero blocking failures.";
  }

  const lowPowerWarning = sampleSize < 10;

  return (
    <div className="border border-line-strong bg-surface rounded-[4px] overflow-hidden">
      <div className="px-4 py-3 border-b border-line bg-subtle/70 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
          CI GATE POLICY SIMULATOR · ci/veritas_ci.py
        </span>
        <span
          className={`text-xs font-mono font-semibold px-2.5 py-0.5 rounded border ${
            outcome === "BLOCKED"
              ? "border-carmine/50 text-carmine bg-canvas"
              : outcome === "ALLOW WITH WARNING"
                ? "border-ochre/50 text-ochre bg-canvas"
                : "border-viridian/50 text-viridian bg-canvas"
          }`}
        >
          {outcome} · exit {exitCode}
        </span>
      </div>

      <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <label htmlFor="sim-blocking" className="text-ink-secondary">
                Newly Failing (Blocking Severity)
              </label>
              <span className="text-ink font-semibold tabular-nums">{blockingFailures}</span>
            </div>
            <input
              id="sim-blocking"
              type="range"
              min={0}
              max={3}
              step={1}
              value={blockingFailures}
              onChange={(e) => setBlockingFailures(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-mono mb-1">
              <label htmlFor="sim-major" className="text-ink-secondary">
                Newly Failing (Major Severity, blocks at &gt;= 3)
              </label>
              <span className="text-ink font-semibold tabular-nums">{majorFailures}</span>
            </div>
            <input
              id="sim-major"
              type="range"
              min={0}
              max={5}
              step={1}
              value={majorFailures}
              onChange={(e) => setMajorFailures(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="sim-pval" className="block text-[11px] font-mono text-ink-secondary mb-1">
                Wilcoxon p-val
              </label>
              <select
                id="sim-pval"
                value={String(pValue)}
                onChange={(e) => setPValue(Number(e.target.value))}
                className="input-field w-full px-2.5 py-1.5 text-xs font-mono"
              >
                <option value="0.012">0.0120 (&lt; 0.05)</option>
                <option value="0.038">0.0380 (&lt; 0.05)</option>
                <option value="0.184">0.1840 (&gt;= 0.05)</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-delta" className="block text-[11px] font-mono text-ink-secondary mb-1">
                Mean Delta
              </label>
              <select
                id="sim-delta"
                value={String(meanDelta)}
                onChange={(e) => setMeanDelta(Number(e.target.value))}
                className="input-field w-full px-2.5 py-1.5 text-xs font-mono"
              >
                <option value="-0.14">-0.1400</option>
                <option value="-0.08">-0.0800</option>
                <option value="0.04">+0.0400</option>
              </select>
            </div>

            <div>
              <label htmlFor="sim-n" className="block text-[11px] font-mono text-ink-secondary mb-1">
                Dataset N
              </label>
              <select
                id="sim-n"
                value={String(sampleSize)}
                onChange={(e) => setSampleSize(Number(e.target.value))}
                className="input-field w-full px-2.5 py-1.5 text-xs font-mono"
              >
                <option value="5">N = 5</option>
                <option value="12">N = 12</option>
                <option value="25">N = 25</option>
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="border border-line bg-canvas rounded-[3px] p-4 font-mono text-xs space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              {outcome === "BLOCKED" ? (
                <ShieldAlert className="w-4 h-4 text-carmine shrink-0" aria-hidden="true" />
              ) : outcome === "ALLOW WITH WARNING" ? (
                <AlertTriangle className="w-4 h-4 text-ochre shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-viridian shrink-0" aria-hidden="true" />
              )}
              <span>CI GATE DECISION: {outcome}</span>
            </div>
            <p className="text-ink-secondary leading-relaxed">{reason}</p>
            <div className="pt-2 border-t border-line text-[11px] text-ink-muted space-y-1">
              <p>Wilcoxon p-val: {pValue.toFixed(4)} | Mean Delta: {meanDelta >= 0 ? `+${meanDelta.toFixed(4)}` : meanDelta.toFixed(4)}</p>
              <p>Blocking failures: {blockingFailures} | Major failures: {majorFailures} | Exit Code: {exitCode}</p>
            </div>
          </div>

          {lowPowerWarning && (
            <p className="text-xs font-mono text-ochre border border-ochre/40 bg-canvas rounded-[2px] px-3 py-2">
              Power notice (wilcoxon.py): Sample size N={sampleSize} is below recommended threshold (N &gt;= 10) for Wilcoxon testing.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
