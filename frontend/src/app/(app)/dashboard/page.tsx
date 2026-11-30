"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { api } from "@/lib/api";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  GitCompare,
  Terminal,
  XCircle,
} from "lucide-react";

export default function OverviewPage() {
  const { activeProject } = useProject();
  const [traces, setTraces] = useState<any[]>([]);
  const [regressions, setRegressions] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [hoveredBucket, setHoveredBucket] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tracesData, regData, alertData] = await Promise.all([
        api.getTraces(undefined, undefined, 100).catch(() => []),
        api.getRegressions().catch(() => []),
        api.getAlerts().catch(() => []),
      ]);
      setTraces(Array.isArray(tracesData) ? tracesData : []);
      setRegressions(Array.isArray(regData) ? regData : []);
      setAlerts(Array.isArray(alertData) ? alertData : []);
    } catch (err: any) {
      setError(err.message || "Failed to load project metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [activeProject?.id, loadData]);

  const metrics = useMemo(() => {
    if (traces.length === 0) {
      return {
        totalRequests: 0,
        avgLatency: null as number | null,
        p95Latency: null as number | null,
        totalTokens: 0,
        totalCost: 0,
        errorCount: 0,
        errorRate: null as number | null,
      };
    }

    const latencies = traces
      .map((t) => Number(t.latency_ms || 0))
      .sort((a, b) => a - b);
    const avgLatency = Math.round(
      latencies.reduce((sum, v) => sum + v, 0) / latencies.length
    );
    const p95Index = Math.min(
      latencies.length - 1,
      Math.floor(latencies.length * 0.95)
    );
    const p95Latency = latencies[p95Index];
    const totalTokens = traces.reduce(
      (sum, t) => sum + Number(t.total_tokens || 0),
      0
    );
    const totalCost = traces.reduce(
      (sum, t) => sum + Number(t.cost_usd || 0),
      0
    );
    const errorCount = traces.filter((t) => t.status !== "SUCCESS").length;
    const errorRate = Math.round((errorCount / traces.length) * 1000) / 10;

    return {
      totalRequests: traces.length,
      avgLatency,
      p95Latency,
      totalTokens,
      totalCost,
      errorCount,
      errorRate,
    };
  }, [traces]);

  // Bucket recent traces chronologically into up to 12 smooth intervals
  const chartBuckets = useMemo(() => {
    if (traces.length === 0) return [];
    const sorted = [...traces].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const bucketCount = Math.min(12, Math.max(4, sorted.length));
    const chunkSize = Math.ceil(sorted.length / bucketCount);
    const buckets: {
      label: string;
      count: number;
      avgLatency: number;
      errors: number;
    }[] = [];

    for (let i = 0; i < sorted.length; i += chunkSize) {
      const slice = sorted.slice(i, i + chunkSize);
      const avgLat = Math.round(
        slice.reduce((s, t) => s + Number(t.latency_ms || 0), 0) / slice.length
      );
      const errs = slice.filter((t) => t.status !== "SUCCESS").length;
      const dt = new Date(slice[0].created_at);
      buckets.push({
        label: dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        count: slice.length,
        avgLatency: avgLat,
        errors: errs,
      });
    }
    return buckets;
  }, [traces]);

  const openAlerts = alerts.filter((a) => a.triage_status !== "RESOLVED");
  const latestReg = regressions.length > 0 ? regressions[0] : null;
  const maxBucketLatency = Math.max(
    1,
    ...chartBuckets.map((b) => b.avgLatency)
  );

  const handleResolveAlert = async (alertId: string, status: string) => {
    setUpdatingAlertId(alertId);
    try {
      await api.updateAlertStatus(
        alertId,
        status,
        `Updated to ${status} from Overview console.`
      );
      await loadData();
    } catch {
      // ignore quietly or display inline if needed
    } finally {
      setUpdatingAlertId(null);
    }
  };

  return (
    <>
      <Header
        title="Overview"
        subtitle={
          activeProject
            ? `Telemetry and evaluation status for ${activeProject.name}`
            : "Workspace telemetry and recent activity"
        }
      />

      <main className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        {error && (
          <div className="p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-400">
            {error}
          </div>
        )}

        {/* Empty Onboarding State when a new project has zero traces */}
        {!loading && traces.length === 0 && (
          <div className="surface-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2 text-sm font-semibold text-ink">
                <Terminal className="w-4 h-4 text-accent" />
                <span>No traces recorded yet</span>
              </div>
              <p className="text-xs text-ink-secondary max-w-xl">
                Connect your application using an API key or run a test handshake event to start inspecting requests, latencies, and token costs.
              </p>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <Link href="/onboarding" className="btn-primary text-xs px-3.5 py-2">
                Setup SDK
              </Link>
              <Link href="/projects" className="btn-secondary text-xs px-3.5 py-2">
                API Keys
              </Link>
            </div>
          </div>
        )}

        {/* Top 4 KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-card p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Requests</span>
              <Activity className="w-3.5 h-3.5" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {loading ? "—" : metrics.totalRequests.toLocaleString()}
              </span>
              {traces.length > 0 && (
                <span className="text-[11px] font-mono text-ink-secondary">
                  Recent sample
                </span>
              )}
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Latency (Avg / P95)</span>
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {metrics.avgLatency !== null ? `${metrics.avgLatency} ms` : "—"}
              </span>
              {metrics.p95Latency !== null && (
                <span className="text-[11px] font-mono text-ink-secondary tabular-nums">
                  P95: {metrics.p95Latency} ms
                </span>
              )}
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Estimated Spend</span>
              <DollarSign className="w-3.5 h-3.5" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {traces.length > 0 ? `$${metrics.totalCost.toFixed(4)}` : "—"}
              </span>
              <span className="text-[11px] font-mono text-ink-secondary tabular-nums">
                {metrics.totalTokens.toLocaleString()} tok
              </span>
            </div>
          </div>

          <div className="surface-card p-4">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Errors & Refusals</span>
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {metrics.errorRate !== null ? `${metrics.errorRate}%` : "—"}
              </span>
              {traces.length > 0 && (
                <span className="text-[11px] font-mono text-ink-secondary tabular-nums">
                  {metrics.errorCount} non-200
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Latency & Volume Chart + Alerts / Regression Status */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Chart Panel (7 cols) */}
          <div className="lg:col-span-7 surface-card p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between pb-4 border-b border-line">
              <div>
                <h2 className="text-sm font-medium text-ink">
                  Latency & Request Distribution
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Chronological latency buckets across captured traces
                </p>
              </div>
              {hoveredBucket !== null && chartBuckets[hoveredBucket] && (
                <div className="text-right font-mono text-[11px]">
                  <span className="text-ink font-medium">
                    {chartBuckets[hoveredBucket].avgLatency} ms
                  </span>
                  <span className="text-ink-muted ml-2">
                    ({chartBuckets[hoveredBucket].count} req)
                  </span>
                </div>
              )}
            </div>

            {chartBuckets.length > 0 ? (
              <div className="pt-5 pb-1">
                <div className="relative h-44 flex items-end gap-2 pl-10 border-b border-line pb-2">
                  {/* Subtle Y-axis reference lines */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 bottom-2 flex flex-col justify-between text-[10px] font-mono text-ink-muted">
                    <div className="flex items-center">
                      <span className="w-9 text-right pr-2 tabular-nums">{maxBucketLatency}</span>
                      <div className="flex-1 border-t border-dashed border-line" />
                    </div>
                    <div className="flex items-center">
                      <span className="w-9 text-right pr-2 tabular-nums">{Math.round(maxBucketLatency / 2)}</span>
                      <div className="flex-1 border-t border-dashed border-line" />
                    </div>
                    <div className="flex items-center">
                      <span className="w-9 text-right pr-2">0ms</span>
                      <div className="flex-1" />
                    </div>
                  </div>

                  {chartBuckets.map((b, i) => {
                    const heightPct = Math.max(
                      10,
                      Math.round((b.avgLatency / maxBucketLatency) * 100)
                    );
                    const hasError = b.errors > 0;
                    return (
                      <div
                        key={i}
                        onMouseEnter={() => setHoveredBucket(i)}
                        onMouseLeave={() => setHoveredBucket(null)}
                        className="flex-1 flex flex-col items-center group cursor-pointer h-full justify-end relative z-10"
                      >
                        <div className="w-full relative flex items-end justify-center h-full">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full max-w-[28px] rounded-t transition-all duration-150 ${
                              hasError
                                ? "bg-amber-500/75 group-hover:bg-amber-400"
                                : "bg-accent/55 group-hover:bg-accent"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pl-10 pt-2">
                  {chartBuckets.map((b, i) => (
                    <span
                      key={i}
                      className="flex-1 text-center text-[10px] font-mono text-ink-muted truncate"
                    >
                      {b.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-xs text-ink-muted">
                No trace latency series available yet.
              </div>
            )}
          </div>

          {/* Alerts & Latest Regression Check (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            {/* Active Alerts */}
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-ink">
                  Production Alerts
                </h2>
                <span className="text-[11px] font-mono text-ink-muted">
                  {openAlerts.length} open
                </span>
              </div>

              {openAlerts.length > 0 ? (
                <div className="space-y-2.5">
                  {openAlerts.slice(0, 2).map((alert) => (
                    <div
                      key={alert.id}
                      className="p-3 rounded-lg border border-line bg-canvas text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-ink capitalize">
                          {alert.metric_name.replace("_", " ")} shift
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          {alert.triage_status}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        Feature: <span className="font-mono">{alert.feature_name}</span>
                        {alert.p_value !== null && alert.p_value !== undefined
                          ? ` · p = ${Number(alert.p_value).toFixed(4)}`
                          : ""}
                      </p>
                      <div className="flex items-center space-x-2 pt-1">
                        <button
                          onClick={() => handleResolveAlert(alert.id, "RESOLVED")}
                          disabled={updatingAlertId === alert.id}
                          className="btn-secondary text-[11px] px-2.5 py-1 disabled:opacity-50"
                        >
                          {updatingAlertId === alert.id ? "Updating..." : "Mark Resolved"}
                        </button>
                        <Link
                          href={`/traces?feature=${encodeURIComponent(alert.feature_name)}`}
                          className="text-[11px] text-ink-secondary hover:text-ink underline"
                        >
                          Inspect traces
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-line bg-canvas flex items-center space-x-2.5 text-xs text-ink-secondary">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>All monitored endpoints are within normal variance.</span>
                </div>
              )}
            </div>

            {/* Latest Regression Check */}
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-ink">
                  Latest CI Comparison
                </h2>
                <Link
                  href="/evaluations?tab=regressions"
                  className="text-xs text-ink-secondary hover:text-ink inline-flex items-center space-x-1"
                >
                  <span>Details</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {latestReg ? (
                <div className="p-3 rounded-lg border border-line bg-canvas text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-ink-secondary">
                      {latestReg.trigger}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                        latestReg.gate_decision === "BLOCK"
                          ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                          : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                      }`}
                    >
                      {latestReg.gate_decision}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-muted line-clamp-2">
                    {latestReg.decision_reason || "Automated benchmark comparison"}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-line bg-canvas flex items-center space-x-2.5 text-xs text-ink-muted">
                  <GitCompare className="w-4 h-4 shrink-0" />
                  <span>No CI regression runs recorded yet.</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Traces Table */}
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 className="text-sm font-medium text-ink">Recent Traces</h2>
            <Link
              href="/traces"
              className="text-xs text-ink-secondary hover:text-ink inline-flex items-center space-x-1"
            >
              <span>View all</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {traces.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-muted">
              Traces will appear here as soon as requests are logged to this project.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-subtle/60 text-ink-muted border-b border-line">
                  <tr>
                    <th className="py-2.5 px-3 sm:px-5 font-medium">Trace ID</th>
                    <th className="py-2.5 px-3 sm:px-4 font-medium">Feature</th>
                    <th className="hidden md:table-cell py-2.5 px-4 font-medium">Tokens</th>
                    <th className="hidden sm:table-cell py-2.5 px-4 font-medium">Est. Cost</th>
                    <th className="py-2.5 px-3 sm:px-4 font-medium">Latency</th>
                    <th className="py-2.5 px-3 sm:px-4 font-medium">Status</th>
                    <th className="hidden sm:table-cell py-2.5 px-5 font-medium text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {traces.slice(0, 8).map((t) => (
                    <tr
                      key={t.id}
                      className="hover:bg-subtle/40 transition-colors"
                    >
                      <td className="py-2.5 px-3 sm:px-5 font-mono">
                        <Link
                          href={`/traces?id=${t.id}`}
                          className="text-ink hover:underline"
                        >
                          {t.id.slice(0, 8)}...
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 sm:px-4 text-ink-secondary max-w-[120px] sm:max-w-none truncate">
                        {t.feature_name}
                      </td>
                      <td className="hidden md:table-cell py-2.5 px-4 font-mono text-ink-secondary tabular-nums">
                        {t.total_tokens || 0}
                      </td>
                      <td className="hidden sm:table-cell py-2.5 px-4 font-mono text-ink-secondary tabular-nums">
                        ${Number(t.cost_usd ?? 0).toFixed(6)}
                      </td>
                      <td className="py-2.5 px-3 sm:px-4 font-mono text-ink-secondary tabular-nums whitespace-nowrap">
                        {t.latency_ms} ms
                      </td>
                      <td className="py-2.5 px-3 sm:px-4">
                        {t.status === "SUCCESS" ? (
                          <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>OK</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            <XCircle className="w-2.5 h-2.5" />
                            <span>{t.status}</span>
                          </span>
                        )}
                      </td>
                      <td className="hidden sm:table-cell py-2.5 px-5 text-right text-ink-muted tabular-nums">
                        {new Date(t.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
