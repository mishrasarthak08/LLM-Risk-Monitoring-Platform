"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { api } from "@/lib/api";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  GitCompare,
  Layers,
  RefreshCw,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";

type ChartMetric = "latency" | "volume" | "cost" | "errors";
type TimeWindow = "all" | "7d" | "24h";

const FEATURE_PALETTE = ["bg-accent", "bg-cobalt", "bg-sage", "bg-ochre"];

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export default function OverviewPage() {
  const { activeProject } = useProject();
  const { toast } = useToast();
  const [traces, setTraces] = useState<any[]>([]);
  const [regressions, setRegressions] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [evaluatingDrift, setEvaluatingDrift] = useState(false);
  const [alertFilter, setAlertFilter] = useState<"open" | "resolved">("open");
  const [hoveredBucket, setHoveredBucket] = useState<number | null>(null);
  const [chartMetric, setChartMetric] = useState<ChartMetric>("latency");
  const [timeWindow, setTimeWindow] = useState<TimeWindow>("all");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tracesData, regData, alertData] = await Promise.all([
        api.getTraces(undefined, undefined, 150).catch(() => []),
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

  const filteredTraces = useMemo(() => {
    if (timeWindow === "all") return traces;
    const cutoffMs =
      timeWindow === "24h" ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    return traces.filter(
      (t) => now - new Date(t.created_at).getTime() <= cutoffMs
    );
  }, [traces, timeWindow]);

  const metrics = useMemo(() => {
    if (filteredTraces.length === 0) {
      return {
        totalRequests: 0,
        avgLatency: null as number | null,
        p95Latency: null as number | null,
        totalTokens: 0,
        totalCost: 0,
        errorCount: 0,
        errorRate: null as number | null,
        passRate: null as number | null,
      };
    }

    const latencies = filteredTraces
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
    const totalTokens = filteredTraces.reduce(
      (sum, t) => sum + Number(t.total_tokens || 0),
      0
    );
    const totalCost = filteredTraces.reduce(
      (sum, t) => sum + Number(t.cost_usd || 0),
      0
    );
    const errorCount = filteredTraces.filter((t) => t.status !== "SUCCESS").length;
    const errorRate =
      Math.round((errorCount / filteredTraces.length) * 1000) / 10;
    const passRate = Math.round((100 - errorRate) * 10) / 10;

    return {
      totalRequests: filteredTraces.length,
      avgLatency,
      p95Latency,
      totalTokens,
      totalCost,
      errorCount,
      errorRate,
      passRate,
    };
  }, [filteredTraces]);

  const featureBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; count: number; totalLatency: number; totalCost: number; okCount: number }
    >();
    filteredTraces.forEach((t) => {
      const key = t.feature_name || "default";
      const prev = map.get(key) || {
        name: key,
        count: 0,
        totalLatency: 0,
        totalCost: 0,
        okCount: 0,
      };
      prev.count += 1;
      prev.totalLatency += Number(t.latency_ms || 0);
      prev.totalCost += Number(t.cost_usd || 0);
      if (t.status === "SUCCESS") prev.okCount += 1;
      map.set(key, prev);
    });
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        avgLatency: Math.round(item.totalLatency / item.count),
        sharePct: Math.round((item.count / Math.max(1, filteredTraces.length)) * 100),
        passPct: Math.round((item.okCount / item.count) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [filteredTraces]);

  // Bucket traces into chronological telemetry slices
  const chartBuckets = useMemo(() => {
    if (filteredTraces.length === 0) return [];
    const sorted = [...filteredTraces].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const bucketCount = Math.min(12, Math.max(2, sorted.length));
    const chunkSize = Math.max(1, Math.ceil(sorted.length / bucketCount));
    const buckets: {
      label: string;
      fullTime: string;
      count: number;
      avgLatency: number;
      cost: number;
      errors: number;
    }[] = [];

    for (let i = 0; i < sorted.length; i += chunkSize) {
      const slice = sorted.slice(i, i + chunkSize);
      const avgLat = Math.round(
        slice.reduce((s, t) => s + Number(t.latency_ms || 0), 0) / slice.length
      );
      const totalCost = slice.reduce(
        (s, t) => s + Number(t.cost_usd || 0),
        0
      );
      const errs = slice.filter((t) => t.status !== "SUCCESS").length;
      const dt = new Date(slice[0].created_at);
      buckets.push({
        label: dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        fullTime: dt.toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        count: slice.length,
        avgLatency: avgLat,
        cost: totalCost,
        errors: errs,
      });
    }
    return buckets;
  }, [filteredTraces]);

  const svgWidth = 640;
  const svgHeight = 180;
  const padX = 14;
  const padY = 18;

  const chartSeries = useMemo(() => {
    if (chartBuckets.length === 0) {
      return {
        values: [] as number[],
        maxVal: 1,
        points: [] as { x: number; y: number }[],
        linePath: "",
        areaPath: "",
        strokeVar: "--accent-rgb",
        unit: "ms",
      };
    }

    const values = chartBuckets.map((b) =>
      chartMetric === "latency"
        ? b.avgLatency
        : chartMetric === "volume"
        ? b.count
        : chartMetric === "cost"
        ? Number((b.cost * 1000).toFixed(4)) // millidollars for clear plot scale
        : b.errors
    );
    const maxVal = Math.max(
      chartMetric === "errors" ? 1 : 0.0001,
      ...values
    );
    const usableW = svgWidth - padX * 2;
    const usableH = svgHeight - padY * 2;

    const points = values.map((val, idx) => {
      const x =
        values.length === 1
          ? svgWidth / 2
          : padX + (idx / (values.length - 1)) * usableW;
      const y = padY + usableH - (val / maxVal) * usableH;
      return { x, y };
    });

    const linePath = buildSmoothPath(points);
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${svgHeight - 6} L ${points[0].x.toFixed(1)} ${svgHeight - 6} Z`
        : "";

    const strokeVar =
      chartMetric === "latency"
        ? "--accent-rgb"
        : chartMetric === "volume"
        ? "--cobalt-rgb"
        : chartMetric === "cost"
        ? "--sage-rgb"
        : "--berry-rgb";

    const unit =
      chartMetric === "latency"
        ? "ms"
        : chartMetric === "volume"
        ? "req"
        : chartMetric === "cost"
        ? "m$"
        : "err";

    return { values, maxVal, points, linePath, areaPath, strokeVar, unit };
  }, [chartBuckets, chartMetric]);

  const openAlerts = alerts.filter((a) => a.triage_status !== "RESOLVED");
  const resolvedAlerts = alerts.filter((a) => a.triage_status === "RESOLVED");
  const visibleAlerts = alertFilter === "open" ? openAlerts : resolvedAlerts;
  const latestReg = regressions.length > 0 ? regressions[0] : null;

  const handleResolveAlert = async (alertId: string, status: string) => {
    setUpdatingAlertId(alertId);
    try {
      await api.updateAlertStatus(
        alertId,
        status,
        `Updated to ${status} from Overview console.`
      );
      toast({
        title: status === "RESOLVED" ? "Alert marked resolved" : "Alert updated",
        tone: "success",
      });
      await loadData();
    } catch (err: any) {
      toast({
        title: "Failed to update alert",
        description: err.message,
        tone: "error",
      });
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const handleRunDriftScan = async () => {
    const primaryFeature = featureBreakdown[0]?.name || "credit_memo_v1";
    setEvaluatingDrift(true);
    try {
      const detected = await api.evaluateDrift(primaryFeature, 24);
      await loadData();
      toast({
        title:
          Array.isArray(detected) && detected.length > 0
            ? `${detected.length} production drift alert(s) surfaced`
            : "Health check complete — no anomalies detected",
        description: `Analyzed feature "${primaryFeature}" across trailing 24h`,
        tone: Array.isArray(detected) && detected.length > 0 ? "info" : "success",
      });
    } catch (err: any) {
      toast({
        title: "Drift check failed",
        description: err.message,
        tone: "error",
      });
    } finally {
      setEvaluatingDrift(false);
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
        actions={
          <div className="hidden sm:flex items-center bg-surface border border-line rounded-lg p-0.5 text-[11px] font-mono">
            {(
              [
                { id: "all", label: "All" },
                { id: "7d", label: "7d" },
                { id: "24h", label: "24h" },
              ] as const
            ).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setTimeWindow(w.id)}
                className={`px-2 py-1 rounded-md transition-colors ${
                  timeWindow === w.id
                    ? "bg-primary-bg text-primary-fg font-medium"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        }
      />

      <main className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        {error && (
          <div className="p-3 rounded-lg border border-berry/25 bg-berry/10 text-xs text-berry animate-enter">
            {error}
          </div>
        )}

        {/* Empty Onboarding State */}
        {!loading && filteredTraces.length === 0 && (
          <div className="surface-card p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-enter">
            <div className="space-y-1">
              <div className="flex items-center space-x-2 text-sm font-semibold text-ink">
                <Terminal className="w-4 h-4 text-accent" />
                <span>
                  {timeWindow === "all"
                    ? "No traces recorded yet"
                    : `No traces recorded in the last ${timeWindow}`}
                </span>
              </div>
              <p className="text-xs text-ink-secondary max-w-xl">
                Connect your application using an API key or send a test handshake event to begin tracking requests, latencies, and token spend.
              </p>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <Link href="/onboarding" className="btn-accent text-xs px-3.5 py-2">
                Setup SDK
              </Link>
              <Link href="/projects" className="btn-secondary text-xs px-3.5 py-2">
                API Keys
              </Link>
            </div>
          </div>
        )}

        {/* Top 4 KPIs with Staggered Reveal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-card surface-interactive p-4 animate-enter">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Requests</span>
              <span className="p-1.5 rounded-lg bg-cobalt/10 text-cobalt">
                <Activity className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {loading ? "—" : metrics.totalRequests.toLocaleString()}
              </span>
              {metrics.passRate !== null && (
                <span className="text-[11px] font-mono text-sage">
                  {metrics.passRate}% OK
                </span>
              )}
            </div>
          </div>

          <div className="surface-card surface-interactive p-4 animate-enter-1">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Latency (Avg / P95)</span>
              <span className="p-1.5 rounded-lg bg-accent/10 text-accent">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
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

          <div className="surface-card surface-interactive p-4 animate-enter-2">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Estimated Spend</span>
              <span className="p-1.5 rounded-lg bg-sage/10 text-sage">
                <DollarSign className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {filteredTraces.length > 0 ? `$${metrics.totalCost.toFixed(4)}` : "—"}
              </span>
              <span className="text-[11px] font-mono text-ink-secondary tabular-nums">
                {metrics.totalTokens.toLocaleString()} tok
              </span>
            </div>
          </div>

          <div className="surface-card surface-interactive p-4 animate-enter-3">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span>Errors &amp; Refusals</span>
              <span
                className={`p-1.5 rounded-lg ${
                  metrics.errorCount > 0
                    ? "bg-berry/10 text-berry"
                    : "bg-sage/10 text-sage"
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {metrics.errorRate !== null ? `${metrics.errorRate}%` : "—"}
              </span>
              {filteredTraces.length > 0 && (
                <span className="text-[11px] font-mono text-ink-secondary tabular-nums">
                  {metrics.errorCount} non-200
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Spline Telemetry + Alerts/CI */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive Chart Panel (7 cols) */}
          <div className="lg:col-span-7 surface-card p-5 flex flex-col justify-between animate-enter-2">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Latency &amp; Request Distribution
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  {hoveredBucket !== null && chartBuckets[hoveredBucket]
                    ? `${chartBuckets[hoveredBucket].fullTime} · ${chartBuckets[hoveredBucket].avgLatency} ms · ${chartBuckets[hoveredBucket].count} req · $${chartBuckets[hoveredBucket].cost.toFixed(5)}`
                    : "Chronological telemetry across captured traces"}
                </p>
              </div>

              <div className="flex items-center bg-canvas border border-line rounded-lg p-0.5 text-[11px]">
                {(
                  [
                    { id: "latency", label: "Latency" },
                    { id: "volume", label: "Volume" },
                    { id: "cost", label: "Spend" },
                    { id: "errors", label: "Errors" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMetric(m.id)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      chartMetric === m.id
                        ? "bg-primary-bg text-primary-fg shadow-sm"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {chartBuckets.length > 0 ? (
              <div className="pt-4">
                <div className="relative rounded-xl border border-line bg-canvas/60 overflow-hidden p-3">
                  <div className="pointer-events-none absolute inset-0 dot-grid" />
                  <svg
                    key={chartMetric}
                    viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                    className="w-full h-44 relative z-10 overflow-visible"
                    onMouseLeave={() => setHoveredBucket(null)}
                  >
                    {/* Reference gridlines */}
                    {[0.2, 0.5, 0.85].map((pct, i) => {
                      const y = padY + (svgHeight - padY * 2) * pct;
                      return (
                        <line
                          key={i}
                          x1={padX}
                          x2={svgWidth - padX}
                          y1={y}
                          y2={y}
                          stroke="var(--border-subtle)"
                          strokeDasharray="3 4"
                          strokeWidth="1"
                        />
                      );
                    })}

                    {/* Subtle tinted wash beneath spline */}
                    {chartSeries.areaPath && (
                      <path
                        d={chartSeries.areaPath}
                        fill={`rgb(var(${chartSeries.strokeVar}) / 0.12)`}
                      />
                    )}

                    {/* Animated spline stroke */}
                    {chartSeries.linePath && (
                      <path
                        d={chartSeries.linePath}
                        fill="none"
                        stroke={`rgb(var(${chartSeries.strokeVar}))`}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        className="animate-draw-path"
                      />
                    )}

                    {/* Vertical hover guide + interactive data nodes */}
                    {hoveredBucket !== null &&
                      chartSeries.points[hoveredBucket] && (
                        <line
                          x1={chartSeries.points[hoveredBucket].x}
                          x2={chartSeries.points[hoveredBucket].x}
                          y1={8}
                          y2={svgHeight - 6}
                          stroke="var(--border-strong)"
                          strokeDasharray="2 3"
                          strokeWidth="1.2"
                        />
                      )}

                    {chartSeries.points.map((pt, idx) => {
                      const isHovered = hoveredBucket === idx;
                      const sliceW =
                        chartSeries.points.length > 1
                          ? (svgWidth - padX * 2) / (chartSeries.points.length - 1)
                          : svgWidth;
                      return (
                        <g key={idx}>
                          <rect
                            x={pt.x - sliceW / 2}
                            y={0}
                            width={Math.max(24, sliceW)}
                            height={svgHeight}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredBucket(idx)}
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isHovered ? 5.5 : 3.2}
                            fill={
                              isHovered
                                ? `rgb(var(${chartSeries.strokeVar}))`
                                : "var(--bg-surface)"
                            }
                            stroke={`rgb(var(${chartSeries.strokeVar}))`}
                            strokeWidth="2"
                            className="transition-all duration-150 pointer-events-none"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {/* Scale labels + X timeline */}
                  <div className="flex items-center justify-between text-[10px] font-mono text-ink-muted pt-1 border-t border-line/70">
                    <span>{chartBuckets[0]?.label}</span>
                    <span>
                      Peak:{" "}
                      <strong className="text-ink">
                        {chartMetric === "cost"
                          ? `$${(chartSeries.maxVal / 1000).toFixed(5)}`
                          : `${chartSeries.maxVal} ${chartSeries.unit}`}
                      </strong>
                    </span>
                    <span>{chartBuckets[chartBuckets.length - 1]?.label}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center text-xs text-ink-muted">
                No trace latency series available yet.
              </div>
            )}

            {/* Feature Breakdown Strip */}
            {featureBreakdown.length > 0 && (
              <div className="pt-4 mt-4 border-t border-line space-y-2.5">
                <div className="flex items-center justify-between text-[11px] text-ink-muted">
                  <span className="inline-flex items-center space-x-1.5 font-medium text-ink-secondary">
                    <Layers className="w-3.5 h-3.5 text-cobalt" />
                    <span>Traffic &amp; Spend by Feature</span>
                  </span>
                  <span className="font-mono">Click to filter traces</span>
                </div>
                <div className="space-y-2">
                  {featureBreakdown.map((feat, i) => (
                    <Link
                      key={feat.name}
                      href={`/traces?feature=${encodeURIComponent(feat.name)}`}
                      className="block group"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-mono text-ink group-hover:text-accent transition-colors truncate">
                          {feat.name}
                        </span>
                        <span className="font-mono text-[11px] text-ink-secondary tabular-nums shrink-0">
                          {feat.count} req · {feat.avgLatency}ms · ${feat.totalCost.toFixed(4)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
                        <div
                          className={`h-full rounded-full ${FEATURE_PALETTE[i % FEATURE_PALETTE.length]} transition-all duration-500`}
                          style={{ width: `${Math.max(6, feat.sharePct)}%` }}
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Alerts & Latest Regression Check (5 cols) */}
          <div className="lg:col-span-5 space-y-4 animate-enter-3">
            {/* Production Alerts */}
            <div className="surface-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <h2 className="text-sm font-semibold text-ink whitespace-nowrap">
                    Production Alerts
                  </h2>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle text-ink-secondary whitespace-nowrap shrink-0">
                    {openAlerts.length} open
                  </span>
                </div>
                <div className="flex items-center space-x-1.5 shrink-0">
                  <div className="flex items-center bg-canvas border border-line rounded-md p-0.5 text-[10px] whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setAlertFilter("open")}
                      className={`px-2 py-0.5 rounded whitespace-nowrap ${
                        alertFilter === "open"
                          ? "bg-subtle text-ink font-medium"
                          : "text-ink-muted"
                      }`}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => setAlertFilter("resolved")}
                      className={`px-2 py-0.5 rounded whitespace-nowrap ${
                        alertFilter === "resolved"
                          ? "bg-subtle text-ink font-medium"
                          : "text-ink-muted"
                      }`}
                    >
                      Resolved ({resolvedAlerts.length})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunDriftScan}
                    disabled={evaluatingDrift || filteredTraces.length === 0}
                    className="btn-secondary px-2 py-1 text-[11px] inline-flex items-center space-x-1 whitespace-nowrap disabled:opacity-50"
                    title="Run statistical health scan across recent traces"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${evaluatingDrift ? "animate-spin text-accent" : ""}`}
                    />
                    <span className="hidden sm:inline">Scan</span>
                  </button>
                </div>
              </div>

              {visibleAlerts.length > 0 ? (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-0.5">
                  {visibleAlerts.slice(0, 3).map((alert) => (
                    <div
                      key={alert.id}
                      className="p-3 rounded-lg border border-line bg-canvas text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-ink capitalize">
                          {alert.metric_name.replace(/_/g, " ")}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                            alert.triage_status === "RESOLVED"
                              ? "bg-sage/10 text-sage border-sage/25"
                              : alert.severity === "CRITICAL"
                              ? "bg-berry/10 text-berry border-berry/25"
                              : "bg-ochre/10 text-ochre border-ochre/25"
                          }`}
                        >
                          {alert.triage_status}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-muted font-mono">
                        Feature: {alert.feature_name} · p ={" "}
                        {Number(alert.p_value).toFixed(4)}
                      </p>
                      <div className="flex items-center space-x-2 pt-0.5">
                        {alert.triage_status !== "RESOLVED" && (
                          <button
                            onClick={() =>
                              handleResolveAlert(alert.id, "RESOLVED")
                            }
                            disabled={updatingAlertId === alert.id}
                            className="btn-secondary text-[11px] px-2.5 py-1 disabled:opacity-50"
                          >
                            {updatingAlertId === alert.id
                              ? "Saving..."
                              : "Mark Resolved"}
                          </button>
                        )}
                        <Link
                          href={`/traces?feature=${encodeURIComponent(
                            alert.feature_name
                          )}`}
                          className="text-[11px] text-accent hover:underline"
                        >
                          Inspect traces
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-line bg-canvas flex items-center space-x-2.5 text-xs text-ink-muted">
                  <ShieldCheck className="w-4 h-4 text-sage shrink-0" />
                  <span>
                    {alertFilter === "open"
                      ? "All monitored metrics are within baseline thresholds."
                      : "No resolved alerts yet."}
                  </span>
                </div>
              )}
            </div>

            {/* Latest Regression Check */}
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">
                  Latest CI Comparison
                </h2>
                <Link
                  href="/evaluations?tab=regressions"
                  className="text-xs text-ink-secondary hover:text-accent inline-flex items-center space-x-1 transition-colors"
                >
                  <span>Details</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {latestReg ? (
                <div className="p-3.5 rounded-lg border border-line bg-canvas text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-ink">
                      {latestReg.trigger}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                        latestReg.gate_decision === "BLOCK"
                          ? "bg-berry/10 text-berry border-berry/25"
                          : "bg-sage/10 text-sage border-sage/25"
                      }`}
                    >
                      {latestReg.gate_decision}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-muted line-clamp-2 leading-relaxed">
                    {latestReg.decision_reason || "Automated benchmark comparison"}
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-lg border border-line bg-canvas flex items-center space-x-2.5 text-xs text-ink-muted">
                  <GitCompare className="w-4 h-4 shrink-0 text-cobalt" />
                  <span>No CI regression runs recorded yet.</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Traces Table */}
        <div className="surface-card overflow-hidden animate-enter-4">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Recent Traces</h2>
            <Link
              href="/traces"
              className="text-xs text-ink-secondary hover:text-accent inline-flex items-center space-x-1 transition-colors"
            >
              <span>View all</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {filteredTraces.length === 0 ? (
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
                  {filteredTraces.slice(0, 8).map((t) => (
                    <tr
                      key={t.id}
                      className="hover:bg-subtle/40 transition-colors"
                    >
                      <td className="py-2.5 px-3 sm:px-5 font-mono">
                        <Link
                          href={`/traces?id=${t.id}`}
                          className="text-ink hover:text-accent hover:underline transition-colors"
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
                          <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-sage/10 text-sage border border-sage/25">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>OK</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-berry/10 text-berry border border-berry/25">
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
