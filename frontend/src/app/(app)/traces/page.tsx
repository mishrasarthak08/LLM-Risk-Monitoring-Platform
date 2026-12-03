"use client";

import React, { Suspense, useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { Modal } from "@/components/ui/Modal";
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
  Copy,
  Layers,
  Lock,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";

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

function TracesContent() {
  const { activeProject } = useProject();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const initialFeature = searchParams.get("feature") || "ALL";

  const [traces, setTraces] = useState<TraceRecord[]>([]);
  const [selectedTrace, setSelectedTrace] = useState<TraceRecord | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [filterFeature, setFilterFeature] = useState<string>(initialFeature);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [copiedPayload, setCopiedPayload] = useState(false);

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

  const loadTraces = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getTraces(undefined, undefined, 100);
      const list = Array.isArray(data) ? data : [];
      setTraces(list);
      if (initialId) {
        const found = list.find((t) => t.id === initialId);
        if (found) {
          setSelectedTrace(found);
          return;
        }
      }
      if (list.length > 0) {
        setSelectedTrace((prev: TraceRecord | null) =>
          prev && list.some((x) => x.id === prev.id) ? prev : list[0]
        );
      } else {
        setSelectedTrace(null);
      }
    } catch {
      setTraces([]);
      setSelectedTrace(null);
    } finally {
      setLoading(false);
    }
  }, [initialId]);

  useEffect(() => {
    loadTraces();
  }, [activeProject?.id, loadTraces]);

  const distinctFeatures = useMemo(() => {
    const set = new Set<string>();
    traces.forEach((t) => {
      if (t.feature_name) set.add(t.feature_name);
    });
    return Array.from(set);
  }, [traces]);

  const filtered = useMemo(() => {
    return traces.filter((t) => {
      if (filterStatus !== "ALL" && t.status !== filterStatus) return false;
      if (filterFeature !== "ALL" && t.feature_name !== filterFeature)
        return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const hay = `${t.id} ${t.feature_name} ${t.output_text || ""} ${JSON.stringify(
          t.input_payload || {}
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [traces, filterStatus, filterFeature, searchQuery]);

  const maxFilteredLatency = useMemo(
    () => Math.max(1, ...filtered.map((t) => Number(t.latency_ms || 0))),
    [filtered]
  );

  const hasRedactedPii = useMemo(() => {
    if (!selectedTrace) return false;
    const raw = JSON.stringify(selectedTrace.input_payload || {});
    return raw.includes("[REDACTED_");
  }, [selectedTrace]);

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
        subtitle="Inspect LLM requests, span latencies, token usage, and outputs"
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto space-y-5">
        {/* Filter Strip */}
        <div className="border border-line bg-surface p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3">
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
                placeholder="Search ID, feature, or text..."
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
              className="inline-flex items-center bg-canvas border border-line-control rounded p-0.5"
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

          <div className="flex items-center space-x-3 text-xs text-ink-secondary">
            <span className="font-mono tabular-nums">{filtered.length} traces</span>
            <button
              type="button"
              onClick={loadTraces}
              className="btn-secondary p-1.5"
              title="Refresh traces"
              aria-label="Refresh traces"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin text-accent" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Unified Master-Detail Split Sheet */}
        <div className="border border-line bg-surface grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line min-h-[560px]">
          {/* Left Request Index */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="px-4 py-2.5 border-b border-line bg-subtle flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.06em] text-ink-secondary">
              <span>Requests</span>
              <span className="text-ink-muted">Newest first</span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-line max-h-[360px] lg:max-h-[680px]">
              {filtered.length === 0 ? (
                <div className="p-8 text-center text-xs text-ink-muted">
                  {loading
                    ? "Loading traces..."
                    : "No matching traces found for this project."}
                </div>
              ) : (
                filtered.map((trace) => {
                  const isSelected = selectedTrace?.id === trace.id;
                  const relLat = Math.max(
                    6,
                    Math.round(
                      (Number(trace.latency_ms || 0) / maxFilteredLatency) * 100
                    )
                  );
                  const isSlow = relLat >= 85;
                  return (
                    <button
                      key={trace.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedTrace(trace)}
                      className={`w-full text-left p-3.5 transition-colors block border-l-2 ${
                        isSelected
                          ? "bg-subtle border-accent"
                          : "border-transparent hover:bg-subtle/45"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink truncate">
                          {trace.feature_name}
                        </span>
                        {trace.status === "SUCCESS" ? (
                          <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-viridian/10 text-viridian border border-viridian/30 shrink-0">
                            <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>OK</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-carmine/10 text-carmine border border-carmine/30 shrink-0">
                            <XCircle className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>{trace.status}</span>
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-ink-secondary truncate mt-1">
                        {summarizeInput(trace.input_payload)}
                      </p>

                      <div className="flex items-center justify-between gap-2 mt-2">
                        <div className="flex items-center space-x-2 text-[11px] text-ink-muted font-mono tabular-nums">
                          <span>{trace.id.slice(0, 8)}</span>
                          <span>·</span>
                          <span
                            className={`inline-flex items-center space-x-1 ${
                              isSlow ? "text-ochre font-semibold" : ""
                            }`}
                          >
                            {isSlow && (
                              <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
                            )}
                            <span>{trace.latency_ms}ms</span>
                          </span>
                          <span>·</span>
                          <span>{trace.total_tokens || 0} tok</span>
                        </div>
                        <div
                          className="w-16 h-1 bg-code border border-line overflow-hidden shrink-0"
                          aria-hidden="true"
                        >
                          <div
                            className={`h-full ${isSlow ? "bg-ochre" : "bg-mineral"}`}
                            style={{ width: `${relLat}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Detail Dossier */}
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col overflow-hidden">
            {selectedTrace ? (
              <div
                key={selectedTrace.id}
                className="space-y-5 overflow-y-auto lg:max-h-[680px] animate-panel"
              >
                {/* Trace Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-line">
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <h2 className="text-base font-semibold text-ink truncate">
                        {selectedTrace.feature_name}
                      </h2>
                      <span className="text-[10px] font-mono uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[2px] bg-subtle border border-line text-ink-secondary">
                        {selectedTrace.trace_type}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-ink-muted mt-1 break-all">
                      {selectedTrace.id}
                    </p>
                  </div>

                  <div className="flex items-center flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={openSaveToDataset}
                      className="btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center space-x-1.5"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                      <span>Save to Dataset</span>
                    </button>
                    {selectedTrace.status === "SUCCESS" ? (
                      <span className="inline-flex items-center space-x-1 text-xs font-mono px-2 py-1 rounded-[2px] bg-viridian/10 text-viridian border border-viridian/30 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>SUCCESS</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center space-x-1 text-xs font-mono px-2 py-1 rounded-[2px] bg-carmine/10 text-carmine border border-carmine/30 shrink-0">
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{selectedTrace.status}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Ruled 4-Cell Metrics Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-line bg-canvas/50">
                  <div className="py-3 px-3 sm:px-4 border-b border-r sm:border-b-0 border-line">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                      Latency
                    </span>
                    <span className="text-sm font-semibold font-mono text-accent tabular-nums">
                      {selectedTrace.latency_ms} ms
                    </span>
                  </div>
                  <div className="py-3 px-3 sm:px-4 border-b sm:border-b-0 sm:border-r border-line">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                      Est. Cost
                    </span>
                    <span className="text-sm font-semibold font-mono text-viridian tabular-nums">
                      ${Number(selectedTrace.cost_usd ?? 0).toFixed(6)}
                    </span>
                  </div>
                  <div className="py-3 px-3 sm:px-4 border-r border-line">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                      Input Tokens
                    </span>
                    <span className="text-sm font-semibold font-mono text-mineral tabular-nums">
                      {selectedTrace.input_tokens || 0}
                    </span>
                  </div>
                  <div className="py-3 px-3 sm:px-4">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                      Output Tokens
                    </span>
                    <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                      {selectedTrace.output_tokens || 0}
                    </span>
                  </div>
                </div>

                {/* Error Message Banner */}
                {selectedTrace.error_message && (
                  <div
                    role="alert"
                    className="p-3 border border-carmine/35 bg-carmine/10 text-xs text-carmine flex items-start space-x-2"
                  >
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <span className="font-semibold">Error: </span>
                      <span>{selectedTrace.error_message}</span>
                    </div>
                  </div>
                )}

                {/* Execution Spans */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-1.5 text-xs font-medium text-ink">
                    <Layers className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
                    <span>Execution Spans</span>
                  </div>
                  <div className="bg-canvas border border-line p-3.5 space-y-2.5 font-mono text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-ink font-medium">{selectedTrace.feature_name}</span>
                      <span className="text-ink-secondary tabular-nums">
                        {selectedTrace.latency_ms}ms
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-subtle overflow-hidden">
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
                          return (
                            <div key={sp.id} className="space-y-1 pl-3 border-l border-line-strong">
                              <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center space-x-2">
                                  <span className="text-ink">{sp.name}</span>
                                  <span className="text-[10px] text-ink-secondary bg-subtle border border-line px-1.5 py-0.5 rounded-[2px]">
                                    {sp.span_type}
                                  </span>
                                </div>
                                <span className="text-ink-muted tabular-nums">
                                  {sp.latency_ms}ms
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-subtle overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className={`h-full ${getSpanTone(sp.span_type)}`}
                                />
                              </div>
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
                    <div className="flex items-center space-x-2">
                      <span>Input Payload</span>
                      {hasRedactedPii && (
                        <span className="inline-flex items-center space-x-1 text-[10px] font-mono text-mineral bg-mineral/10 border border-mineral/30 px-1.5 py-0.5 rounded-[2px]">
                          <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                          <span>PII Redacted</span>
                        </span>
                      )}
                    </div>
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
                  <pre className="bg-code border border-line p-3.5 text-xs text-ink font-mono overflow-x-auto leading-relaxed">
                    {JSON.stringify(selectedTrace.input_payload, null, 2)}
                  </pre>
                </div>

                {/* Output */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-ink">
                    Completion Output
                  </span>
                  <div className="bg-code border border-line p-3.5 text-xs text-ink whitespace-pre-wrap leading-relaxed">
                    {selectedTrace.output_text ||
                      selectedTrace.error_message ||
                      "No completion text recorded."}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-ink-muted">
                Select a request from the list to inspect details.
              </div>
            )}
          </div>
        </div>

        {/* Accessible Modal: Save Trace to Dataset */}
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
