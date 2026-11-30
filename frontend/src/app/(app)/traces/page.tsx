"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { api } from "@/lib/api";
import {
  Check,
  CheckCircle2,
  Copy,
  Layers,
  Lock,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";

function TracesContent() {
  const { activeProject } = useProject();
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const initialFeature = searchParams.get("feature") || "ALL";

  const [traces, setTraces] = useState<any[]>([]);
  const [selectedTrace, setSelectedTrace] = useState<any | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [filterFeature, setFilterFeature] = useState<string>(initialFeature);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [copiedPayload, setCopiedPayload] = useState(false);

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
        setSelectedTrace((prev: any) =>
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
        const hay = `${t.id} ${t.feature_name} ${t.output_text || ""} ${JSON.stringify(t.input_payload || {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [traces, filterStatus, filterFeature, searchQuery]);

  const hasRedactedPii = useMemo(() => {
    if (!selectedTrace) return false;
    const raw = JSON.stringify(selectedTrace.input_payload || {});
    return raw.includes("[REDACTED_");
  }, [selectedTrace]);

  return (
    <>
      <Header
        title="Traces"
        subtitle="Inspect LLM requests, span latencies, token usage, and outputs"
      />

      <main className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5">
        {/* Filter Bar */}
        <div className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-ink-muted" />
              <input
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

            <div className="flex items-center bg-canvas border border-line rounded-md p-0.5">
              {["ALL", "SUCCESS", "REFUSAL", "ERROR"].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                    filterStatus === status
                      ? "bg-subtle text-ink"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {status === "ALL" ? "All" : status}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-3 text-xs text-ink-muted">
            <span className="font-mono tabular-nums">{filtered.length} traces</span>
            <button
              onClick={loadTraces}
              className="btn-secondary p-1.5"
              title="Refresh traces"
              aria-label="Refresh traces"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Master-Detail View */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[560px]">
          {/* Trace List */}
          <div className="lg:col-span-5 surface-card overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-line bg-subtle/50 text-xs font-medium text-ink-secondary">
              Requests
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-line max-h-[680px]">
              {filtered.length === 0 ? (
                <div className="p-8 text-center text-xs text-ink-muted">
                  {loading
                    ? "Loading traces..."
                    : "No matching traces found for this project."}
                </div>
              ) : (
                filtered.map((trace) => {
                  const isSelected = selectedTrace?.id === trace.id;
                  return (
                    <button
                      key={trace.id}
                      type="button"
                      onClick={() => setSelectedTrace(trace)}
                      className={`w-full text-left p-3.5 transition-colors block ${
                        isSelected ? "bg-subtle" : "hover:bg-subtle/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-ink truncate">
                          {trace.feature_name}
                        </span>
                        {trace.status === "SUCCESS" ? (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 shrink-0">
                            OK
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 shrink-0">
                            {trace.status}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2.5 mt-1.5 text-[11px] text-ink-muted font-mono tabular-nums">
                        <span>{trace.id.slice(0, 8)}</span>
                        <span>·</span>
                        <span>{trace.latency_ms}ms</span>
                        <span>·</span>
                        <span>{trace.total_tokens || 0} tok</span>
                        <span>·</span>
                        <span>${Number(trace.cost_usd ?? 0).toFixed(5)}</span>
                      </div>

                      <div className="text-[10px] text-ink-muted mt-1">
                        {new Date(trace.created_at).toLocaleString()}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Detail Inspector */}
          <div className="lg:col-span-7 surface-card p-5 flex flex-col overflow-hidden">
            {selectedTrace ? (
              <div className="space-y-5 overflow-y-auto max-h-[680px]">
                {/* Header */}
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-line">
                  <div className="min-w-0">
                    <div className="flex items-center space-x-2">
                      <h2 className="text-sm font-semibold text-ink truncate">
                        {selectedTrace.feature_name}
                      </h2>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle border border-line text-ink-secondary">
                        {selectedTrace.trace_type}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-ink-muted mt-0.5 truncate">
                      {selectedTrace.id}
                    </p>
                  </div>
                  {selectedTrace.status === "SUCCESS" ? (
                    <span className="inline-flex items-center space-x-1 text-xs font-mono text-emerald-500 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>SUCCESS</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center space-x-1 text-xs font-mono text-rose-400 shrink-0">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{selectedTrace.status}</span>
                    </span>
                  )}
                </div>

                {/* Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-canvas border border-line rounded-lg p-3">
                  <div>
                    <span className="block text-[11px] text-ink-muted">Latency</span>
                    <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                      {selectedTrace.latency_ms} ms
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-ink-muted">Est. Cost</span>
                    <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                      ${Number(selectedTrace.cost_usd ?? 0).toFixed(6)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-ink-muted">Input Tokens</span>
                    <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                      {selectedTrace.input_tokens || 0}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-ink-muted">Output Tokens</span>
                    <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                      {selectedTrace.output_tokens || 0}
                    </span>
                  </div>
                </div>

                {/* Error Notice */}
                {selectedTrace.error_message && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-400">
                    <span className="font-medium">Error: </span>
                    {selectedTrace.error_message}
                  </div>
                )}

                {/* Real Span Waterfall */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-1.5 text-xs font-medium text-ink-secondary">
                    <Layers className="w-3.5 h-3.5 text-ink-muted" />
                    <span>Execution Spans</span>
                  </div>
                  <div className="bg-canvas border border-line rounded-lg p-3 space-y-2 font-mono text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-ink">{selectedTrace.feature_name}</span>
                      <span className="text-ink-muted tabular-nums">
                        {selectedTrace.latency_ms}ms
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
                      <div className="h-full bg-accent w-full rounded-full" />
                    </div>

                    {selectedTrace.spans && selectedTrace.spans.length > 0 && (
                      <div className="pt-2 space-y-2 border-t border-line">
                        {selectedTrace.spans.map((sp: any) => {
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
                            <div key={sp.id} className="space-y-1 pl-3 border-l border-line">
                              <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center space-x-2">
                                  <span className="text-ink">{sp.name}</span>
                                  <span className="text-[10px] text-ink-muted bg-subtle px-1.5 py-0.5 rounded">
                                    {sp.span_type}
                                  </span>
                                </div>
                                <span className="text-ink-muted tabular-nums">
                                  {sp.latency_ms}ms
                                </span>
                              </div>
                              <div className="w-full h-1 rounded-full bg-subtle overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className="h-full bg-ink-secondary rounded-full"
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
                  <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                    <div className="flex items-center space-x-2">
                      <span>Input Payload</span>
                      {hasRedactedPii && (
                        <span className="inline-flex items-center space-x-1 text-[10px] font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">
                          <Lock className="w-2.5 h-2.5" />
                          <span>PII Redacted</span>
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(
                          JSON.stringify(selectedTrace.input_payload, null, 2)
                        );
                        setCopiedPayload(true);
                        setTimeout(() => setCopiedPayload(false), 1800);
                      }}
                      className="text-[11px] text-ink-muted hover:text-ink inline-flex items-center space-x-1"
                    >
                      {copiedPayload ? (
                        <>
                          <Check className="w-3 h-3 text-accent" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy JSON</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="bg-code border border-line rounded-lg p-3 text-xs text-ink-secondary font-mono overflow-x-auto leading-relaxed">
                    {JSON.stringify(selectedTrace.input_payload, null, 2)}
                  </pre>
                </div>

                {/* Output */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-ink-secondary">
                    Completion Output
                  </span>
                  <div className="bg-code border border-line rounded-lg p-3 text-xs text-ink whitespace-pre-wrap leading-relaxed">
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
