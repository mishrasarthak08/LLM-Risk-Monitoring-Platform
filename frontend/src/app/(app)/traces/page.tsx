"use client";

import React, { Suspense, useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import {
  api,
  DatasetRecord,
  getErrorMessage,
  SpanRecord,
  TraceRecord,
} from "@/lib/api";
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Layers,
  Lock,
  RefreshCw,
  Search,
  Terminal,
  XCircle,
} from "lucide-react";

const PAGE_SIZE = 100;

type TraceTimeWindow = "all" | "7d" | "24h";

function getSpanTone(spanType?: string): string {
  const t = (spanType || "").toLowerCase();
  if (t.includes("retrieval") || t.includes("vector") || t.includes("embed")) {
    return "bg-mineral";
  }
  if (t.includes("tool") || t.includes("guard") || t.includes("parse")) {
    return "bg-viridian";
  }
  if (t.includes("eval") || t.includes("judge")) {
    return "bg-ochre";
  }
  return "bg-accent";
}

function summarizeInput(payload: Record<string, unknown> | null | undefined): string {
  if (!payload || typeof payload !== "object") return "—";
  const entries = Object.entries(payload).slice(0, 2);
  if (entries.length === 0) return "{}";
  return entries
    .map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(" · ");
}

function formatTraceTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function TracesContent() {
  const { activeProject } = useProject();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const initialFeature = searchParams.get("feature") || "ALL";

  const [traces, setTraces] = useState<TraceRecord[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedTrace, setSelectedTrace] = useState<TraceRecord | null>(null);
  const [expandedSpanId, setExpandedSpanId] = useState<string | null>(null);
  const [showMetadata, setShowMetadata] = useState(false);

  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [filterFeature, setFilterFeature] = useState<string>(initialFeature);
  const [timeWindow, setTimeWindow] = useState<TraceTimeWindow>("all");
  const [windowAnchorMs, setWindowAnchorMs] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Save-to-Dataset modal state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [targetDatasetId, setTargetDatasetId] = useState("");
  const [caseNotes, setCaseNotes] = useState("");
  const [caseMustMention, setCaseMustMention] = useState("");
  const [caseMustNot, setCaseMustNot] = useState("");
  const [caseSeverity, setCaseSeverity] = useState<"minor" | "major" | "blocking">("major");
  const [savingToDataset, setSavingToDataset] = useState(false);

  const searchInputId = useId();
  const dsSelectId = useId();
  const mentionInputId = useId();
  const mustNotInputId = useId();
  const severitySelectId = useId();
  const notesInputId = useId();

  const hydrateTraceDetail = useCallback(async (trace: TraceRecord) => {
    setSelectedTrace(trace);
    setExpandedSpanId(null);
    try {
      const detail = await api.getTraceDetail(trace.id);
      setSelectedTrace((prev) => (prev?.id === detail.id ? detail : prev));
    } catch {
      // Keep list-level trace snapshot cleanly if detail refresh fails
    }
  }, []);

  const loadTraces = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getTraces(undefined, undefined, PAGE_SIZE, 0);
      const list = Array.isArray(data) ? data : [];
      setTraces(list);
      setHasMore(list.length === PAGE_SIZE);
      setWindowAnchorMs(Date.now());

      if (initialId) {
        const found = list.find((t) => t.id === initialId);
        if (found) {
          void hydrateTraceDetail(found);
          return;
        }
        try {
          const direct = await api.getTraceDetail(initialId);
          setTraces((prev) => (prev.some((x) => x.id === direct.id) ? prev : [direct, ...prev]));
          setSelectedTrace(direct);
          return;
        } catch {
          // fall back to first trace in list
        }
      }

      if (list.length > 0) {
        setSelectedTrace((prev) => {
          const next = prev && list.some((x) => x.id === prev.id) ? prev : list[0];
          return next;
        });
      } else {
        setSelectedTrace(null);
      }
    } catch (err: unknown) {
      setTraces([]);
      setSelectedTrace(null);
      setLoadError(getErrorMessage(err, "Failed to load traces."));
    } finally {
      setLoading(false);
    }
  }, [initialId, hydrateTraceDetail]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadTraces();
    }, 0);
    return () => window.clearTimeout(id);
  }, [activeProject?.id, loadTraces]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const batch = await api.getTraces(undefined, undefined, PAGE_SIZE, traces.length);
      const next = Array.isArray(batch) ? batch : [];
      setTraces((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        const deduped = next.filter((t) => !seen.has(t.id));
        return [...prev, ...deduped];
      });
      setHasMore(next.length === PAGE_SIZE);
    } catch (err: unknown) {
      toast({
        title: "Failed to load additional traces",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const distinctFeatures = useMemo(() => {
    const set = new Set<string>();
    traces.forEach((t) => {
      if (t.feature_name) set.add(t.feature_name);
    });
    return Array.from(set);
  }, [traces]);

  const filtered = useMemo(() => {
    const cutoffMs =
      timeWindow === "24h"
        ? 24 * 60 * 60 * 1000
        : timeWindow === "7d"
        ? 7 * 24 * 60 * 60 * 1000
        : 0;

    return traces.filter((t) => {
      if (filterStatus !== "ALL" && t.status !== filterStatus) return false;
      if (filterFeature !== "ALL" && t.feature_name !== filterFeature) return false;
      if (cutoffMs > 0 && windowAnchorMs > 0) {
        if (windowAnchorMs - new Date(t.created_at).getTime() > cutoffMs) return false;
      }
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hay = `${t.id} ${t.feature_name} ${t.output_text || ""} ${
          t.error_message || ""
        } ${JSON.stringify(t.input_payload || {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [traces, filterStatus, filterFeature, timeWindow, windowAnchorMs, searchQuery]);

  const maxFilteredLatency = useMemo(
    () => Math.max(1, ...filtered.map((t) => Number(t.latency_ms || 0))),
    [filtered]
  );

  const hasRedactedPii = useMemo(() => {
    if (!selectedTrace) return false;
    const raw = `${JSON.stringify(selectedTrace.input_payload || {})}${
      selectedTrace.output_text || ""
    }${selectedTrace.error_message || ""}`;
    return raw.includes("[REDACTED_");
  }, [selectedTrace]);

  const handleListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (filtered.length === 0) return;
    const idx = selectedTrace
      ? filtered.findIndex((t) => t.id === selectedTrace.id)
      : -1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = filtered[Math.min(filtered.length - 1, Math.max(0, idx + 1))];
      if (next) void hydrateTraceDetail(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = filtered[Math.max(0, idx <= 0 ? 0 : idx - 1)];
      if (prev) void hydrateTraceDetail(prev);
    }
  };

  const openSaveToDataset = async () => {
    if (!selectedTrace) return;
    setCaseNotes(
      `Captured from trace ${selectedTrace.id.slice(0, 8)} (${selectedTrace.feature_name})`
    );
    setCaseSeverity(selectedTrace.status !== "SUCCESS" ? "blocking" : "major");
    setShowSaveModal(true);
    try {
      const ds = await api.getDatasets();
      const arr = Array.isArray(ds) ? ds : [];
      setDatasets(arr);
      if (arr.length > 0 && !targetDatasetId) {
        setTargetDatasetId(arr[0].id);
      }
    } catch {
      setDatasets([]);
    }
  };

  const handleSaveToDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrace || !targetDatasetId) return;
    setSavingToDataset(true);
    try {
      const line = JSON.stringify({
        category: selectedTrace.status !== "SUCCESS" ? "known_failure" : "production_sample",
        severity: caseSeverity,
        input_payload: selectedTrace.input_payload || {},
        expected_criteria: {
          must_mention: caseMustMention
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          must_not: caseMustNot
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        },
        notes: caseNotes,
      });
      await api.importDatasetJsonl(targetDatasetId, line);
      setShowSaveModal(false);
      setCaseMustMention("");
      setCaseMustNot("");
      toast({
        title: "Trace added to benchmark dataset",
        description: "Open Evaluations → Test Datasets to run regression checks against it.",
        tone: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Failed to save case",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setSavingToDataset(false);
    }
  };

  return (
    <>
      <Header
        title="Traces"
        subtitle="Inspect captured LLM executions, nested spans, redaction markers, and latency"
        actions={
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Trace time window"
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
              onClick={loadTraces}
              className="btn-secondary h-8 px-2.5 text-xs"
              title="Refresh traces"
              aria-label="Refresh traces"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin text-accent" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        }
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto space-y-5">
        {loadError && (
          <div
            role="alert"
            className="p-3.5 rounded-[3px] border border-carmine/40 bg-carmine/10 text-xs text-carmine flex items-center justify-between gap-3"
          >
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadTraces}
              className="btn-secondary px-2.5 py-1 text-[11px] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Filter Strip */}
        <div className="panel-elevated p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <div className="relative w-full sm:w-64">
              <label htmlFor={searchInputId} className="sr-only">
                Search traces by ID, feature, or text
              </label>
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-2.5 text-ink-muted"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="text"
                placeholder="Search ID, feature, or payload..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input-field w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>

            {distinctFeatures.length > 0 && (
              <select
                value={filterFeature}
                onChange={(e) => setFilterFeature(e.target.value)}
                className="input-field px-2.5 py-1.5 text-xs"
                aria-label="Filter by feature"
              >
                <option value="ALL">All features</option>
                {distinctFeatures.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            )}

            <div
              role="tablist"
              aria-label="Filter traces by status"
              className="inline-flex items-center bg-canvas border border-line-control rounded-[4px] p-0.5"
            >
              {["ALL", "SUCCESS", "REFUSAL", "ERROR"].map((status) => (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={filterStatus === status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-2.5 py-1 rounded-[3px] text-[11px] font-medium transition-colors ${
                    filterStatus === status
                      ? "bg-primary-bg text-primary-fg"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {status === "ALL" ? "All" : status}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-ink-secondary font-mono tabular-nums">
            <span>{filtered.length} shown</span>
            <span className="hidden sm:inline text-ink-muted">↑↓ navigate</span>
          </div>
        </div>

        {/* Master-Detail Investigative Sheet */}
        <div className="panel-elevated grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line min-h-[580px]">
          {/* Left 5 Cols: High-Density Request Feed */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="px-4 py-2.5 border-b border-line bg-subtle flex items-center justify-between">
              <span className="eyebrow-label text-ink-secondary">Request Log</span>
              <span className="eyebrow-label">Newest first</span>
            </div>

            <div
              tabIndex={0}
              onKeyDown={handleListKeyDown}
              aria-label="Trace request list"
              className="flex-1 overflow-y-auto divide-y divide-line max-h-[380px] lg:max-h-[700px] focus:outline-none"
            >
              {filtered.length === 0 ? (
                <div className="p-8 text-center space-y-3 text-xs text-ink-muted">
                  <Terminal className="w-6 h-6 mx-auto text-ink-muted" aria-hidden="true" />
                  <p>
                    {loading
                      ? "Loading traces..."
                      : "No matching traces found for these filters."}
                  </p>
                  {!loading && traces.length === 0 && (
                    <Link href="/onboarding" className="btn-secondary inline-flex px-3 py-1.5 text-xs">
                      Connect SDK
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  {filtered.map((trace) => {
                    const isSelected = selectedTrace?.id === trace.id;
                    const relLat = Math.max(
                      6,
                      Math.round(
                        (Number(trace.latency_ms || 0) / maxFilteredLatency) * 100
                      )
                    );
                    const isSlow = relLat >= 85 && Number(trace.latency_ms || 0) >= 800;
                    return (
                      <button
                        key={trace.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => void hydrateTraceDetail(trace)}
                        className={`w-full text-left px-4 py-3 transition-colors block border-l-2 ${
                          isSelected
                            ? "bg-subtle border-accent"
                            : "border-transparent hover:bg-subtle/45"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink truncate">
                            {trace.feature_name}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[10px] font-mono text-ink-muted tabular-nums">
                              {formatTraceTime(trace.created_at)}
                            </span>
                            <StatusBadge
                              tone={trace.status === "SUCCESS" ? "viridian" : "carmine"}
                            >
                              {trace.status === "SUCCESS" ? "OK" : trace.status}
                            </StatusBadge>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 mt-1.5">
                          <p className="text-[11px] text-ink-secondary truncate flex-1">
                            {summarizeInput(trace.input_payload)}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-ink-muted tabular-nums shrink-0">
                            <span className={isSlow ? "text-ochre font-semibold" : ""}>
                              {isSlow && (
                                <AlertTriangle className="w-2.5 h-2.5 inline mr-0.5" aria-hidden="true" />
                              )}
                              {trace.latency_ms}ms
                            </span>
                            <span>·</span>
                            <span>{trace.total_tokens || 0}t</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {hasMore && (
                    <div className="p-3 text-center bg-canvas/40">
                      <button
                        type="button"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                        className="btn-secondary w-full py-1.5 text-xs"
                      >
                        {loadingMore ? "Loading older traces..." : "Load older traces"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right 7 Cols: Deep Trace Dossier */}
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col overflow-hidden">
            {selectedTrace ? (
              <div
                key={selectedTrace.id}
                className="space-y-5 overflow-y-auto lg:max-h-[700px] pr-1 animate-panel"
              >
                {/* Trace Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-line">
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <h2 className="text-base font-semibold text-ink truncate">
                        {selectedTrace.feature_name}
                      </h2>
                      <StatusBadge tone="neutral">{selectedTrace.trace_type}</StatusBadge>
                      {hasRedactedPii && (
                        <StatusBadge tone="mineral">
                          <Lock className="w-2.5 h-2.5 mr-0.5" aria-hidden="true" />
                          PII Redacted
                        </StatusBadge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] font-mono text-ink-muted break-all">
                        {selectedTrace.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(selectedTrace.id);
                          setCopiedId(true);
                          setTimeout(() => setCopiedId(false), 1500);
                        }}
                        aria-label="Copy trace ID"
                        className="text-ink-muted hover:text-ink p-0.5"
                      >
                        {copiedId ? (
                          <Check className="w-3 h-3 text-viridian" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={openSaveToDataset}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                      <span>Save to Dataset</span>
                    </button>
                    <StatusBadge
                      tone={selectedTrace.status === "SUCCESS" ? "viridian" : "carmine"}
                      dot
                    >
                      {selectedTrace.status}
                    </StatusBadge>
                  </div>
                </div>

                {/* Ruled 4-Cell Telemetry Strip */}
                <div className="grid grid-cols-2 xl:grid-cols-4 border-y border-line bg-canvas/50">
                  <div className="py-3 px-3 sm:px-4 border-b border-r xl:border-b-0 border-line">
                    <span className="eyebrow-label block">Latency</span>
                    <span className="text-sm font-semibold font-mono text-accent tabular-nums">
                      {selectedTrace.latency_ms} ms
                    </span>
                  </div>
                  <div className="py-3 px-3 sm:px-4 border-b xl:border-b-0 xl:border-r border-line">
                    <span className="eyebrow-label block">Est. Cost</span>
                    <span className="text-sm font-semibold font-mono text-viridian tabular-nums">
                      ${Number(selectedTrace.cost_usd ?? 0).toFixed(6)}
                    </span>
                  </div>
                  <div className="py-3 px-3 sm:px-4 border-r border-line">
                    <span className="eyebrow-label block">Input Tokens</span>
                    <span className="text-sm font-semibold font-mono text-mineral tabular-nums">
                      {selectedTrace.input_tokens || 0}
                    </span>
                  </div>
                  <div className="py-3 px-3 sm:px-4">
                    <span className="eyebrow-label block">Output Tokens</span>
                    <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                      {selectedTrace.output_tokens || 0}
                    </span>
                  </div>
                </div>

                {/* Error Message Banner */}
                {selectedTrace.error_message && (
                  <div
                    role="alert"
                    className="p-3 rounded-[3px] border border-carmine/35 bg-carmine/10 text-xs text-carmine flex items-start space-x-2"
                  >
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <span className="font-semibold">Error: </span>
                      <span>{selectedTrace.error_message}</span>
                    </div>
                  </div>
                )}

                {/* Execution Spans Waterfall */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-ink">
                    <span className="inline-flex items-center space-x-1.5">
                      <Layers className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
                      <span>Execution Spans</span>
                    </span>
                    <span className="text-[10px] font-mono text-ink-muted">
                      {(selectedTrace.spans?.length ?? 0) + 1} step(s)
                    </span>
                  </div>
                  <div className="bg-canvas border border-line rounded-[3px] p-3.5 space-y-2.5 font-mono text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-ink font-medium">{selectedTrace.feature_name}</span>
                      <span className="text-ink-secondary tabular-nums">
                        {selectedTrace.latency_ms}ms total
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-subtle rounded-[1px] overflow-hidden">
                      <div className="h-full bg-accent w-full" />
                    </div>

                    {selectedTrace.spans && selectedTrace.spans.length > 0 && (
                      <div className="pt-2.5 space-y-2.5 border-t border-line">
                        {selectedTrace.spans.map((sp: SpanRecord) => {
                          const pct =
                            selectedTrace.latency_ms > 0
                              ? Math.min(
                                  100,
                                  Math.max(
                                    6,
                                    Math.round(
                                      (Number(sp.latency_ms || 0) /
                                        selectedTrace.latency_ms) *
                                        100
                                    )
                                  )
                                )
                              : 100;
                          const isSpanOpen = expandedSpanId === sp.id;
                          const hasSpanIo = Boolean(
                            sp.input_data || sp.output_data || sp.error_message
                          );
                          return (
                            <div
                              key={sp.id}
                              className="space-y-1.5 pl-3 border-l border-line-strong"
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <div className="flex items-center space-x-2 min-w-0">
                                  {hasSpanIo && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedSpanId(isSpanOpen ? null : sp.id)
                                      }
                                      className="text-ink-muted hover:text-ink"
                                      aria-label={`Toggle span payload for ${sp.name}`}
                                    >
                                      {isSpanOpen ? (
                                        <ChevronDown className="w-3 h-3" aria-hidden="true" />
                                      ) : (
                                        <ChevronRight className="w-3 h-3" aria-hidden="true" />
                                      )}
                                    </button>
                                  )}
                                  <span className="text-ink truncate">{sp.name}</span>
                                  <StatusBadge tone="neutral">{sp.span_type}</StatusBadge>
                                </div>
                                <span className="text-ink-muted tabular-nums shrink-0">
                                  {sp.latency_ms}ms · {sp.tokens}t
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-subtle rounded-[1px] overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className={`h-full ${getSpanTone(sp.span_type)}`}
                                />
                              </div>

                              {isSpanOpen && hasSpanIo && (
                                <div className="mt-2 p-2.5 bg-code border border-line rounded-[2px] text-[10px] space-y-1.5 overflow-x-auto">
                                  {sp.error_message && (
                                    <div className="text-carmine">{sp.error_message}</div>
                                  )}
                                  {sp.input_data && (
                                    <pre className="text-ink-secondary">
                                      in: {JSON.stringify(sp.input_data, null, 2)}
                                    </pre>
                                  )}
                                  {sp.output_data && (
                                    <pre className="text-ink">
                                      out: {JSON.stringify(sp.output_data, null, 2)}
                                    </pre>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Input Payload */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-ink">
                    <span>Input Payload</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(
                          JSON.stringify(selectedTrace.input_payload, null, 2)
                        );
                        setCopiedPayload(true);
                        toast({ title: "Input JSON copied", tone: "success" });
                        setTimeout(() => setCopiedPayload(false), 1800);
                      }}
                      className="text-[11px] text-ink-secondary hover:text-ink inline-flex items-center space-x-1 transition-colors"
                    >
                      {copiedPayload ? (
                        <>
                          <Check className="w-3 h-3 text-viridian" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>Copy JSON</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="bg-code border border-line rounded-[3px] p-3.5 text-xs text-ink font-mono overflow-x-auto leading-relaxed">
                    {JSON.stringify(selectedTrace.input_payload, null, 2)}
                  </pre>
                </div>

                {/* Completion Output */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-ink">
                    Completion Output
                  </span>
                  <div className="bg-code border border-line rounded-[3px] p-3.5 text-xs text-ink whitespace-pre-wrap leading-relaxed">
                    {selectedTrace.output_text ||
                      selectedTrace.error_message ||
                      "No completion text recorded."}
                  </div>
                </div>

                {/* Metadata & Provenance Disclosure */}
                <div className="border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={() => setShowMetadata((v) => !v)}
                    aria-expanded={showMetadata}
                    className="inline-flex items-center gap-1.5 text-xs text-ink-secondary hover:text-ink font-medium"
                  >
                    {showMetadata ? (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Metadata &amp; Provenance</span>
                  </button>
                  {showMetadata && (
                    <div className="mt-2.5 p-3 bg-canvas border border-line rounded-[3px] text-[11px] font-mono space-y-2">
                      <div className="flex flex-wrap gap-x-6 gap-y-1 text-ink-secondary">
                        <span>
                          Recorded:{" "}
                          <strong className="text-ink font-normal">
                            {new Date(selectedTrace.created_at).toLocaleString()}
                          </strong>
                        </span>
                        {selectedTrace.prompt_version_id && (
                          <span>
                            Prompt Version:{" "}
                            <strong className="text-ink font-normal">
                              {selectedTrace.prompt_version_id}
                            </strong>
                          </span>
                        )}
                      </div>
                      {selectedTrace.metadata_json && (
                        <pre className="text-ink overflow-x-auto pt-1 border-t border-line">
                          {JSON.stringify(selectedTrace.metadata_json, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-xs text-ink-muted gap-2">
                <CheckCircle2 className="w-5 h-5 text-ink-muted" aria-hidden="true" />
                <span>Select a request from the log to inspect its execution dossier.</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal: Save Trace to Dataset */}
        <Modal
          open={showSaveModal}
          onClose={() => setShowSaveModal(false)}
          title="Save Trace to Test Dataset"
          size="md"
        >
          {datasets.length === 0 ? (
            <div className="space-y-3 text-xs text-ink-secondary">
              <p>No datasets exist in this project yet. Create one in Evaluations first.</p>
              <Link
                href="/evaluations?tab=datasets"
                onClick={() => setShowSaveModal(false)}
                className="btn-primary inline-block px-3 py-1.5 text-xs"
              >
                Go to Datasets
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSaveToDataset} className="space-y-3.5">
              <div>
                <label
                  htmlFor={dsSelectId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Target Dataset
                </label>
                <select
                  id={dsSelectId}
                  value={targetDatasetId}
                  onChange={(e) => setTargetDatasetId(e.target.value)}
                  className="input-field w-full px-3 py-2 text-xs"
                >
                  {datasets.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={mentionInputId}
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    Must Mention
                  </label>
                  <input
                    id={mentionInputId}
                    type="text"
                    value={caseMustMention}
                    onChange={(e) => setCaseMustMention(e.target.value)}
                    placeholder="comma-separated"
                    className="input-field w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label
                    htmlFor={mustNotInputId}
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    Must Not Mention
                  </label>
                  <input
                    id={mustNotInputId}
                    type="text"
                    value={caseMustNot}
                    onChange={(e) => setCaseMustNot(e.target.value)}
                    placeholder="comma-separated"
                    className="input-field w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={severitySelectId}
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    Severity
                  </label>
                  <select
                    id={severitySelectId}
                    value={caseSeverity}
                    onChange={(e) =>
                      setCaseSeverity(e.target.value as "minor" | "major" | "blocking")
                    }
                    className="input-field w-full px-2.5 py-1.5 text-xs"
                  >
                    <option value="minor">Minor</option>
                    <option value="major">Major</option>
                    <option value="blocking">Blocking</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor={notesInputId}
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    Scenario Notes
                  </label>
                  <input
                    id={notesInputId}
                    type="text"
                    value={caseNotes}
                    onChange={(e) => setCaseNotes(e.target.value)}
                    className="input-field w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingToDataset}
                  className="btn-primary px-4 py-1.5 text-xs"
                >
                  {savingToDataset ? "Saving..." : "Save Case"}
                </button>
              </div>
            </form>
          )}
        </Modal>
      </main>
    </>
  );
}

export default function TracesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-ink-muted">Loading traces...</div>}>
      <TracesContent />
    </Suspense>
  );
}
