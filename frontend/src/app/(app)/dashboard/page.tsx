"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge, StatusTone } from "@/components/ui/StatusBadge";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import {
  api,
  DatasetRecord,
  DriftEventRecord,
  getErrorMessage,
  PromptRecord,
  RegressionRunRecord,
  TraceRecord,
} from "@/lib/api";
import {
  ChartMetric,
  TelemetryBucket,
  TelemetryChart,
} from "@/components/charts/TelemetryChart";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  FileCode2,
  FlaskConical,
  GitCompare,
  Layers,
  RefreshCw,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";

type TimeWindow = "all" | "7d" | "24h";

const FEATURE_PALETTE = ["bg-accent", "bg-mineral", "bg-viridian", "bg-ochre"];

const TRIAGE_STATUSES = [
  "OPEN",
  "INVESTIGATING",
  "CONFIRMED_ISSUE",
  "BENIGN_SHIFT",
  "FALSE_POSITIVE",
  "RESOLVED",
] as const;

export default function OverviewPage() {
  const { activeProject } = useProject();
  const { toast } = useToast();
  const [traces, setTraces] = useState<TraceRecord[]>([]);
  const [regressions, setRegressions] = useState<RegressionRunRecord[]>([]);
  const [alerts, setAlerts] = useState<DriftEventRecord[]>([]);
  const [prompts, setPrompts] = useState<PromptRecord[]>([]);
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [evaluatingDrift, setEvaluatingDrift] = useState(false);
  const [alertFilter, setAlertFilter] = useState<"open" | "resolved">("open");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("latency");
  const [timeWindow, setTimeWindow] = useState<TimeWindow>("all");
  const [windowAnchorMs, setWindowAnchorMs] = useState<number>(0);

  // Drift triage modal state
  const [triageTarget, setTriageTarget] = useState<DriftEventRecord | null>(null);
  const [triageStatus, setTriageStatus] = useState<string>("INVESTIGATING");
  const [triageNotes, setTriageNotes] = useState<string>("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tracesRes, regRes, alertRes, promptRes, datasetRes] =
        await Promise.allSettled([
          api.getTraces(undefined, undefined, 150),
          api.getRegressions(),
          api.getAlerts(),
          api.getPrompts(),
          api.getDatasets(),
        ]);

      const failures: string[] = [];
      if (tracesRes.status === "fulfilled") {
        setTraces(Array.isArray(tracesRes.value) ? tracesRes.value : []);
      } else {
        setTraces([]);
        failures.push(getErrorMessage(tracesRes.reason, "Failed to load traces."));
      }

      if (regRes.status === "fulfilled") {
        setRegressions(Array.isArray(regRes.value) ? regRes.value : []);
      } else {
        setRegressions([]);
        failures.push(getErrorMessage(regRes.reason, "Failed to load regressions."));
      }

      if (alertRes.status === "fulfilled") {
        setAlerts(Array.isArray(alertRes.value) ? alertRes.value : []);
      } else {
        setAlerts([]);
        failures.push(getErrorMessage(alertRes.reason, "Failed to load alerts."));
      }

      if (promptRes.status === "fulfilled") {
        setPrompts(Array.isArray(promptRes.value) ? promptRes.value : []);
      } else {
        setPrompts([]);
      }

      if (datasetRes.status === "fulfilled") {
        setDatasets(Array.isArray(datasetRes.value) ? datasetRes.value : []);
      } else {
        setDatasets([]);
      }

      if (failures.length > 0) {
        setError(failures[0]);
      }
      setWindowAnchorMs(Date.now());
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to load project metrics."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [activeProject?.id, loadData]);

  const filteredTraces = useMemo(() => {
    if (timeWindow === "all" || windowAnchorMs === 0) return traces;
    const cutoffMs =
      timeWindow === "24h" ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    return traces.filter(
      (t) => windowAnchorMs - new Date(t.created_at).getTime() <= cutoffMs
    );
  }, [traces, timeWindow, windowAnchorMs]);

  const metrics = useMemo(() => {
    if (filteredTraces.length === 0) {
      return {
        totalRequests: 0,
        avgLatency: null as number | null,
        p95Latency: null as number | null,
        totalTokens: 0,
        totalCost: 0,
        avgCost: 0,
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
    const avgCost = totalCost / filteredTraces.length;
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
      avgCost,
      errorCount,
      errorRate,
      passRate,
    };
  }, [filteredTraces]);

  const featureBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        count: number;
        totalLatency: number;
        totalCost: number;
        okCount: number;
      }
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
        sharePct: Math.round(
          (item.count / Math.max(1, filteredTraces.length)) * 100
        ),
        passPct: Math.round((item.okCount / item.count) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [filteredTraces]);

  const chartBuckets: TelemetryBucket[] = useMemo(() => {
    if (filteredTraces.length === 0) return [];
    const sorted = [...filteredTraces].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const bucketCount = Math.min(12, Math.max(2, sorted.length));
    const chunkSize = Math.max(1, Math.ceil(sorted.length / bucketCount));
    const buckets: TelemetryBucket[] = [];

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

  const openAlerts = alerts.filter((a) => a.triage_status !== "RESOLVED");
  const resolvedAlerts = alerts.filter((a) => a.triage_status === "RESOLVED");
  const visibleAlerts = alertFilter === "open" ? openAlerts : resolvedAlerts;
  const latestReg = regressions.length > 0 ? regressions[0] : null;

  const posture = useMemo<{
    tone: StatusTone;
    label: string;
    summary: string;
  }>(() => {
    if (loading) {
      return {
        tone: "neutral",
        label: "Synchronizing",
        summary: "Reading telemetry, drift monitors, and gate status.",
      };
    }
    const blockedGate = latestReg?.gate_decision === "BLOCK";
    const highErrors = metrics.errorRate !== null && metrics.errorRate >= 5;
    if (blockedGate || openAlerts.length > 0 || highErrors) {
      const issues: string[] = [];
      if (openAlerts.length > 0) issues.push(`${openAlerts.length} open drift alert(s)`);
      if (blockedGate) issues.push("latest CI regression gate blocked");
      if (highErrors) issues.push(`${metrics.errorRate}% trace failure rate`);
      return {
        tone: "ochre",
        label: "Attention Required",
        summary: `Active signals detected: ${issues.join(" · ")}.`,
      };
    }
    if (traces.length === 0) {
      return {
        tone: "accent",
        label: "Awaiting Traffic",
        summary: "Project configured. Send traces or evaluate a benchmark suite to start monitoring.",
      };
    }
    return {
      tone: "viridian",
      label: "Healthy Baseline",
      summary: `${metrics.passRate ?? 100}% request pass rate across ${metrics.totalRequests} traced executions with zero unresolved drift alerts.`,
    };
  }, [loading, latestReg, openAlerts.length, metrics, traces.length]);

  const handleResolveAlert = async (
    alertId: string,
    status: string,
    notes = `Updated to ${status} from Overview console.`
  ) => {
    setUpdatingAlertId(alertId);
    try {
      await api.updateAlertStatus(alertId, status, notes);
      toast({
        title: status === "RESOLVED" ? "Alert marked resolved" : "Alert triage updated",
        tone: "success",
      });
      setTriageTarget(null);
      setTriageNotes("");
      await loadData();
    } catch (err: unknown) {
      toast({
        title: "Failed to update alert",
        description: getErrorMessage(err),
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
        tone:
          Array.isArray(detected) && detected.length > 0 ? "info" : "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Drift check failed",
        description: getErrorMessage(err),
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
            ? `Operational telemetry and reliability status for ${activeProject.name}`
            : "Workspace telemetry and recent activity"
        }
        actions={
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Time window filter"
              className="inline-flex items-center border border-line-control bg-canvas rounded-[4px] p-0.5 text-[11px] font-mono"
            >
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
                  aria-pressed={timeWindow === w.id}
                  onClick={() => {
                    setWindowAnchorMs(Date.now());
                    setTimeWindow(w.id);
                  }}
                  className={`px-2 py-1 rounded-[3px] transition-colors ${
                    timeWindow === w.id
                      ? "bg-primary-bg text-primary-fg font-medium"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              aria-label="Refresh overview telemetry"
              className="btn-secondary h-8 px-2.5 text-xs disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin text-accent" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        }
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto space-y-6">
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-[3px] border border-carmine/40 bg-carmine/10 text-xs text-carmine flex items-center justify-between gap-3"
          >
            <div className="flex items-center space-x-2">
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="btn-secondary px-2.5 py-1 text-[11px] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* System Health Posture & Workspace Inventory Strip */}
        <section
          aria-label="System posture and workspace inventory"
          className="border-y border-line py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <StatusBadge tone={posture.tone} dot className="shrink-0">
              {posture.label}
            </StatusBadge>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {posture.summary}
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-4 text-[11px] font-mono text-ink-secondary shrink-0">
            <Link
              href="/prompts"
              className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
            >
              <FileCode2 className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              <span className="tabular-nums">
                {prompts.length} {prompts.length === 1 ? "prompt" : "prompts"}
              </span>
            </Link>
            <Link
              href="/evaluations?tab=datasets"
              className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
            >
              <FlaskConical className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              <span className="tabular-nums">
                {datasets.length} {datasets.length === 1 ? "dataset" : "datasets"}
              </span>
            </Link>
            <Link
              href="/evaluations?tab=regressions"
              className="inline-flex items-center gap-1.5 hover:text-accent transition-colors"
            >
              <GitCompare className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              <span className="tabular-nums">
                {regressions.length} {regressions.length === 1 ? "gate run" : "gate runs"}
              </span>
            </Link>
          </div>
        </section>

        {/* Empty Project Action Prompt */}
        {!loading && filteredTraces.length === 0 && (
          <div className="panel-elevated p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2 text-sm font-semibold text-ink">
                <Terminal className="w-4 h-4 text-accent" aria-hidden="true" />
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
                Connect SDK
              </Link>
              <Link href="/projects" className="btn-secondary text-xs px-3.5 py-2">
                API Keys
              </Link>
            </div>
          </div>
        )}

        {/* 4-Column Architectural Telemetry Ledger */}
        <section
          aria-label="Key telemetry metrics"
          className="panel-elevated grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="p-4 xl:p-5 border-b sm:border-r lg:border-b-0 border-line">
            <div className="flex items-center justify-between">
              <span className="eyebrow-label">Requests</span>
              <Activity className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-medium tracking-tight text-ink tabular-nums whitespace-nowrap">
                {loading ? "—" : metrics.totalRequests.toLocaleString()}
              </span>
              {metrics.passRate !== null && (
                <span className="text-[11px] font-mono text-viridian tabular-nums whitespace-nowrap">
                  {metrics.passRate}% OK
                </span>
              )}
            </div>
          </div>

          <div className="p-4 xl:p-5 border-b lg:border-b-0 lg:border-r border-line">
            <div className="flex items-center justify-between">
              <span className="eyebrow-label">Latency (Avg)</span>
              <Clock className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-medium tracking-tight text-ink tabular-nums whitespace-nowrap">
                {metrics.avgLatency !== null ? `${metrics.avgLatency} ms` : "—"}
              </span>
              {metrics.p95Latency !== null && (
                <span className="text-[11px] font-mono text-ink-muted tabular-nums whitespace-nowrap">
                  P95 {metrics.p95Latency} ms
                </span>
              )}
            </div>
          </div>

          <div className="p-4 xl:p-5 border-b sm:border-b-0 sm:border-r border-line">
            <div className="flex items-center justify-between">
              <span className="eyebrow-label">Estimated Spend</span>
              <DollarSign className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-medium tracking-tight text-ink tabular-nums whitespace-nowrap">
                {filteredTraces.length > 0 ? `$${metrics.totalCost.toFixed(4)}` : "—"}
              </span>
              <span className="text-[11px] font-mono text-ink-muted tabular-nums whitespace-nowrap">
                {metrics.totalTokens.toLocaleString()} tok
              </span>
            </div>
          </div>

          <div className="p-4 xl:p-5">
            <div className="flex items-center justify-between">
              <span className="eyebrow-label">Errors &amp; Refusals</span>
              <AlertTriangle
                className={`w-3.5 h-3.5 ${
                  metrics.errorCount > 0 ? "text-carmine" : "text-viridian"
                }`}
                aria-hidden="true"
              />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-medium tracking-tight text-ink tabular-nums whitespace-nowrap">
                {metrics.errorRate !== null ? `${metrics.errorRate}%` : "—"}
              </span>
              {filteredTraces.length > 0 && (
                <span className="text-[11px] font-mono text-ink-muted tabular-nums whitespace-nowrap">
                  {metrics.errorCount} flagged
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Asymmetric Telemetry + Operational Triage Workbench (7 / 5 split) */}
        <div className="panel-elevated grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
          {/* Left 7 cols: Telemetry Chart + Feature Performance Matrix */}
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-5">
            <TelemetryChart
              buckets={chartBuckets}
              metric={chartMetric}
              onMetricChange={setChartMetric}
            />

            {featureBreakdown.length > 0 && (
              <div className="pt-5 border-t border-line space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center space-x-1.5 font-medium text-ink">
                    <Layers className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
                    <span>Traffic &amp; Reliability by Feature</span>
                  </span>
                  <span className="eyebrow-label whitespace-nowrap">
                    Filter traces
                  </span>
                </div>

                <div className="space-y-3">
                  {featureBreakdown.map((feat, i) => (
                    <Link
                      key={feat.name}
                      href={`/traces?feature=${encodeURIComponent(feat.name)}`}
                      className="block group"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <span className="font-mono text-ink group-hover:text-accent transition-colors truncate">
                          {feat.name}
                        </span>
                        <span className="font-mono text-[11px] text-ink-secondary tabular-nums shrink-0">
                          {feat.count} req · {feat.passPct}% OK · {feat.avgLatency}ms · ${feat.totalCost.toFixed(4)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-subtle rounded-[1px] overflow-hidden">
                        <div
                          className={`h-full ${FEATURE_PALETTE[i % FEATURE_PALETTE.length]}`}
                          style={{ width: `${Math.max(5, feat.sharePct)}%` }}
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right 5 cols: Production Alerts & Latest CI Comparison */}
          <div className="lg:col-span-5 divide-y divide-line flex flex-col">
            {/* Upper Band: Production Alerts */}
            <div className="p-5 sm:p-6 space-y-3.5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <h2 className="text-sm font-semibold text-ink whitespace-nowrap">
                    Production Alerts
                  </h2>
                  <StatusBadge tone={openAlerts.length > 0 ? "ochre" : "neutral"}>
                    {openAlerts.length} open
                  </StatusBadge>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  <div
                    role="tablist"
                    aria-label="Filter alerts by status"
                    className="inline-flex items-center border border-line-control bg-canvas rounded-[4px] p-0.5 text-[11px]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={alertFilter === "open"}
                      onClick={() => setAlertFilter("open")}
                      className={`px-2 py-0.5 rounded-[3px] whitespace-nowrap transition-colors ${
                        alertFilter === "open"
                          ? "bg-primary-bg text-primary-fg font-medium"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={alertFilter === "resolved"}
                      onClick={() => setAlertFilter("resolved")}
                      className={`px-2 py-0.5 rounded-[3px] whitespace-nowrap transition-colors ${
                        alertFilter === "resolved"
                          ? "bg-primary-bg text-primary-fg font-medium"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      Resolved ({resolvedAlerts.length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleRunDriftScan}
                    disabled={evaluatingDrift || filteredTraces.length === 0}
                    className="btn-secondary px-2.5 py-1 text-[11px] whitespace-nowrap disabled:opacity-50"
                    title="Run statistical drift scan across recent traces"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${evaluatingDrift ? "animate-spin text-accent" : ""}`}
                      aria-hidden="true"
                    />
                    <span>Scan</span>
                  </button>
                </div>
              </div>

              {visibleAlerts.length > 0 ? (
                <div className="divide-y divide-line border-t border-line max-h-64 overflow-y-auto">
                  {visibleAlerts.slice(0, 5).map((alert) => {
                    const isResolved = alert.triage_status === "RESOLVED";
                    const isCritical = alert.severity === "CRITICAL";
                    return (
                      <div
                        key={alert.id}
                        className={`py-3 pl-3 border-l-2 space-y-2 text-xs ${
                          isResolved
                            ? "border-viridian"
                            : isCritical
                            ? "border-carmine"
                            : "border-ochre"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink capitalize">
                            {alert.metric_name.replace(/_/g, " ")}
                          </span>
                          <StatusBadge
                            tone={isResolved ? "viridian" : isCritical ? "carmine" : "ochre"}
                          >
                            {alert.triage_status}
                          </StatusBadge>
                        </div>

                        <p className="text-[11px] text-ink-muted font-mono tabular-nums">
                          {alert.feature_name} · {alert.test_type} · p ={" "}
                          {alert.p_value !== null && alert.p_value !== undefined
                            ? Number(alert.p_value).toFixed(4)
                            : "—"}
                        </p>

                        <div className="flex items-center flex-wrap gap-2">
                          {!isResolved && (
                            <button
                              type="button"
                              onClick={() => handleResolveAlert(alert.id, "RESOLVED")}
                              disabled={updatingAlertId === alert.id}
                              className="btn-secondary text-[11px] px-2.5 py-1 disabled:opacity-50"
                            >
                              {updatingAlertId === alert.id ? "Saving..." : "Mark Resolved"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setTriageTarget(alert);
                              setTriageStatus(alert.triage_status || "INVESTIGATING");
                              setTriageNotes(alert.resolution_notes || "");
                            }}
                            className="text-[11px] text-ink-secondary hover:text-ink underline-offset-2 hover:underline"
                          >
                            Triage note
                          </button>
                          <Link
                            href={`/traces?feature=${encodeURIComponent(alert.feature_name)}`}
                            className="text-[11px] text-accent font-medium hover:underline"
                          >
                            Inspect traces
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="border-t border-line pt-4 flex items-center space-x-2.5 text-xs text-ink-secondary">
                  <ShieldCheck className="w-4 h-4 text-viridian shrink-0" aria-hidden="true" />
                  <span>
                    {alertFilter === "open"
                      ? "All monitored metrics are within baseline thresholds."
                      : "No resolved alerts yet."}
                  </span>
                </div>
              )}
            </div>

            {/* Lower Band: Latest CI Comparison */}
            <div className="p-5 sm:p-6 space-y-3 bg-surface/50">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">
                  Latest CI Comparison
                </h2>
                <Link
                  href="/evaluations?tab=regressions"
                  className="text-xs text-accent font-medium hover:underline inline-flex items-center space-x-1"
                >
                  <span>Details</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {latestReg ? (
                <div className="pt-2.5 border-t border-line text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-ink truncate">
                      {latestReg.trigger}
                    </span>
                    <StatusBadge
                      tone={latestReg.gate_decision === "BLOCK" ? "carmine" : "viridian"}
                      dot
                    >
                      {latestReg.gate_decision}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                    {latestReg.decision_reason || "Automated benchmark comparison"}
                  </p>
                  <div className="flex items-center gap-4 text-[11px] font-mono text-ink-muted tabular-nums">
                    <span>
                      p ={" "}
                      {latestReg.wilcoxon_p_value != null
                        ? Number(latestReg.wilcoxon_p_value).toFixed(4)
                        : "—"}
                    </span>
                    <span>
                      δ ={" "}
                      {latestReg.effect_size != null
                        ? Number(latestReg.effect_size).toFixed(3)
                        : "—"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="pt-2.5 border-t border-line flex items-center space-x-2 text-xs text-ink-muted">
                  <GitCompare className="w-4 h-4 shrink-0 text-mineral" aria-hidden="true" />
                  <span>No CI regression runs recorded yet.</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width Recent Traces Ledger */}
        <section aria-label="Recent traces ledger" className="panel-elevated">
          <div className="px-5 py-3.5 border-b border-line flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Recent Traces</h2>
            <Link
              href="/traces"
              className="text-xs text-accent font-medium hover:underline inline-flex items-center space-x-1"
            >
              <span>View all traces</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {filteredTraces.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-muted">
              Traces will appear here as soon as requests are logged to this project.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-subtle text-ink-secondary border-b border-line font-mono text-[10px] uppercase tracking-[0.06em]">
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
                    <tr key={t.id} className="hover:bg-subtle/45 transition-colors">
                      <td className="py-2.5 px-3 sm:px-5 font-mono">
                        <Link
                          href={`/traces?id=${t.id}`}
                          className="text-ink hover:text-accent hover:underline inline-flex items-center gap-1"
                        >
                          <span>{t.id.slice(0, 8)}</span>
                          <span className="text-ink-muted">…</span>
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 sm:px-4 text-ink-secondary max-w-[140px] sm:max-w-none truncate">
                        <Link
                          href={`/traces?feature=${encodeURIComponent(t.feature_name)}`}
                          className="hover:text-ink transition-colors"
                        >
                          {t.feature_name}
                        </Link>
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
                        <StatusBadge
                          tone={t.status === "SUCCESS" ? "viridian" : "carmine"}
                        >
                          {t.status === "SUCCESS" ? (
                            <span className="inline-flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>OK</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <XCircle className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>{t.status}</span>
                            </span>
                          )}
                        </StatusBadge>
                      </td>
                      <td className="hidden sm:table-cell py-2.5 px-5 text-right font-mono text-ink-muted tabular-nums">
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
        </section>
      </main>

      {/* Drift Triage Note Modal */}
      <Modal
        open={triageTarget !== null}
        onClose={() => setTriageTarget(null)}
        title="Drift Alert Triage"
        description={
          triageTarget
            ? `${triageTarget.metric_name.replace(/_/g, " ")} on ${triageTarget.feature_name}`
            : undefined
        }
        size="md"
      >
        {triageTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleResolveAlert(
                triageTarget.id,
                triageStatus,
                triageNotes.trim() || `Set to ${triageStatus} from triage modal.`
              );
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="eyebrow-label block mb-1.5" htmlFor="triage-status-select">
                Triage Status
              </label>
              <select
                id="triage-status-select"
                value={triageStatus}
                onChange={(e) => setTriageStatus(e.target.value)}
                className="input-field w-full px-3 py-2 text-xs font-mono"
              >
                {TRIAGE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="eyebrow-label block mb-1.5" htmlFor="triage-notes-input">
                Investigation / Resolution Notes
              </label>
              <textarea
                id="triage-notes-input"
                rows={3}
                required
                placeholder="Document root cause, prompt rollout correlation, or benign baseline shift..."
                value={triageNotes}
                onChange={(e) => setTriageNotes(e.target.value)}
                className="input-field w-full px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => setTriageTarget(null)}
                className="btn-secondary px-3.5 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingAlertId === triageTarget.id}
                className="btn-primary px-4 py-2 text-xs disabled:opacity-50"
              >
                {updatingAlertId === triageTarget.id ? "Updating..." : "Save Triage"}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
