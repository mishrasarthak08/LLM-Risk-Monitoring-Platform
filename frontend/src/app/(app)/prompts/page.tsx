"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import {
  api,
  getErrorMessage,
  PromptDiffResponse,
  PromptRecord,
  PromptVersionRecord,
} from "@/lib/api";
import {
  ArrowRight,
  Braces,
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  GitCompare,
  History,
  Plus,
  Send,
  ShieldAlert,
} from "lucide-react";

function extractVariables(template: string, systemInstruction?: string | null): string[] {
  const combined = `${systemInstruction || ""}\n${template || ""}`;
  const matches = combined.match(/\{\{([^}]+)\}\}|\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g);
  if (!matches) return [];
  const clean = matches.map((m) => m.replace(/[{}]/g, "").trim()).filter(Boolean);
  return Array.from(new Set(clean));
}

export default function PromptsPage() {
  const { activeProject } = useProject();
  const { toast } = useToast();
  const [prompts, setPrompts] = useState<PromptRecord[]>([]);
  const [selectedPrompt, setSelectedPrompt] = useState<PromptRecord | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string>("");
  const [workbenchTab, setWorkbenchTab] = useState<"template" | "diff">("template");

  const [diffResult, setDiffResult] = useState<PromptDiffResponse | null>(null);
  const [diffMode, setDiffMode] = useState<"unified" | "split">("unified");
  const [versionA, setVersionA] = useState<string>("");
  const [versionB, setVersionB] = useState<string>("");

  const [showNewPrompt, setShowNewPrompt] = useState(false);
  const [newPromptName, setNewPromptName] = useState("");
  const [newPromptDesc, setNewPromptDesc] = useState("");

  const [showNewVersion, setShowNewVersion] = useState(false);
  const [newSystemInstruction, setNewSystemInstruction] = useState("");
  const [newTemplate, setNewTemplate] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [publishNow, setPublishNow] = useState(false);

  // Deliberate promotion confirmation modal
  const [promoteCandidate, setPromoteCandidate] = useState<PromptVersionRecord | null>(null);
  const [promoting, setPromoting] = useState(false);

  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const promptNameId = useId();
  const promptDescId = useId();
  const verSystemId = useId();
  const verTemplateId = useId();
  const verLabelId = useId();
  const verSummaryId = useId();
  const verPublishId = useId();

  const loadPromptDetail = useCallback(async (promptId: string) => {
    const detail = await api.getPromptDetail(promptId);
    setSelectedPrompt(detail);
    const vers = detail.versions || [];
    const pub = vers.find((v: PromptVersionRecord) => v.is_published) || vers[0];
    setSelectedVersionId(pub ? pub.id : "");

    if (vers.length >= 2) {
      setVersionA(vers[vers.length - 2].id);
      setVersionB(vers[vers.length - 1].id);
      try {
        const d = await api.diffPrompts(
          vers[vers.length - 2].id,
          vers[vers.length - 1].id
        );
        setDiffResult(d);
      } catch {
        setDiffResult(null);
      }
    } else if (vers.length === 1) {
      setVersionA(vers[0].id);
      setVersionB(vers[0].id);
      setDiffResult(null);
    } else {
      setVersionA("");
      setVersionB("");
      setDiffResult(null);
    }
  }, []);

  const loadPrompts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getPrompts();
      const list = Array.isArray(data) ? data : [];
      setPrompts(list);
      if (list.length > 0) {
        await loadPromptDetail(list[0].id);
      } else {
        setSelectedPrompt(null);
        setSelectedVersionId("");
        setDiffResult(null);
      }
    } catch (err: unknown) {
      setPrompts([]);
      setSelectedPrompt(null);
      setLoadError(getErrorMessage(err, "Failed to load prompts."));
    } finally {
      setLoading(false);
    }
  }, [loadPromptDetail]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadPrompts();
    }, 0);
    return () => window.clearTimeout(id);
  }, [activeProject?.id, loadPrompts]);

  const handleCompare = async (aId: string, bId: string) => {
    setVersionA(aId);
    setVersionB(bId);
    if (!aId || !bId || aId === bId) {
      setDiffResult(null);
      return;
    }
    try {
      const d = await api.diffPrompts(aId, bId);
      setDiffResult(d);
    } catch {
      setDiffResult(null);
    }
  };

  const handleCreatePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const slug =
        newPromptName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `prompt-${Date.now()}`;
      const created = await api.createPrompt({
        name: newPromptName,
        slug,
        description: newPromptDesc,
      });
      setShowNewPrompt(false);
      setNewPromptName("");
      setNewPromptDesc("");
      const list = await api.getPrompts();
      setPrompts(list);
      await loadPromptDetail(created.id);
      toast({ title: `Prompt "${created.name}" created`, tone: "success" });
    } catch (err: unknown) {
      toast({
        title: "Failed to create prompt",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPrompt) return;
    setSaving(true);
    try {
      await api.createPromptVersion(selectedPrompt.id, {
        prompt_template: newTemplate,
        system_instruction: newSystemInstruction.trim() || undefined,
        change_summary: newSummary || "Updated prompt template",
        version_label: newLabel || undefined,
        publish: publishNow,
      });
      setShowNewVersion(false);
      setNewSummary("");
      setNewLabel("");
      setNewSystemInstruction("");
      await loadPromptDetail(selectedPrompt.id);
      toast({
        title: publishNow
          ? "New prompt version saved & promoted"
          : "Draft prompt version saved",
        tone: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Failed to save version",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmPromote = async () => {
    if (!selectedPrompt || !promoteCandidate) return;
    setPromoting(true);
    try {
      await api.publishPromptVersion(selectedPrompt.id, promoteCandidate.id);
      await loadPromptDetail(selectedPrompt.id);
      toast({
        title: `Promoted ${promoteCandidate.version_label} to production`,
        tone: "success",
      });
      setPromoteCandidate(null);
    } catch (err: unknown) {
      toast({
        title: "Failed to promote version",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setPromoting(false);
    }
  };

  const activeProductionVersion = useMemo(() => {
    const vers = selectedPrompt?.versions || [];
    return vers.find((v: PromptVersionRecord) => v.is_published) || null;
  }, [selectedPrompt]);

  const inspectedVersion = useMemo(() => {
    const vers = selectedPrompt?.versions || [];
    return (
      vers.find((v: PromptVersionRecord) => v.id === selectedVersionId) ||
      activeProductionVersion ||
      vers[0] ||
      null
    );
  }, [selectedPrompt, selectedVersionId, activeProductionVersion]);

  const versionAObj = useMemo(
    () =>
      selectedPrompt?.versions?.find(
        (v: PromptVersionRecord) => v.id === versionA
      ) || null,
    [selectedPrompt, versionA]
  );
  const versionBObj = useMemo(
    () =>
      selectedPrompt?.versions?.find(
        (v: PromptVersionRecord) => v.id === versionB
      ) || null,
    [selectedPrompt, versionB]
  );

  const detectedVars = useMemo(
    () =>
      extractVariables(
        inspectedVersion?.prompt_template || "",
        inspectedVersion?.system_instruction
      ),
    [inspectedVersion]
  );

  const editorPreviewVars = useMemo(
    () => extractVariables(newTemplate, newSystemInstruction),
    [newTemplate, newSystemInstruction]
  );

  const openVersionEditor = (baseVersion?: PromptVersionRecord | null) => {
    const source = baseVersion || inspectedVersion;
    setNewSystemInstruction(source?.system_instruction || "");
    setNewTemplate(source?.prompt_template || "");
    setNewSummary("");
    setNewLabel("");
    setPublishNow(false);
    setShowNewVersion(true);
  };

  return (
    <>
      <Header
        title="Prompts"
        subtitle="Version immutable templates, inspect structural diffs, and promote production releases"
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
              onClick={loadPrompts}
              className="btn-secondary px-2.5 py-1 text-[11px] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Top Control Bar */}
        <div className="panel-elevated p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <select
              value={selectedPrompt?.id || ""}
              onChange={(e) => {
                setWorkbenchTab("template");
                void loadPromptDetail(e.target.value);
              }}
              disabled={prompts.length === 0}
              className="input-field px-3 py-1.5 text-xs w-full sm:w-auto sm:min-w-[260px] max-w-full"
              aria-label="Select prompt"
            >
              {prompts.length === 0 ? (
                <option value="">No prompts yet</option>
              ) : (
                prompts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.slug})
                  </option>
                ))
              )}
            </select>

            {selectedPrompt && (
              <Link
                href="/evaluations?tab=regressions"
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <GitCompare className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
                <span>Test in Evaluations</span>
                <ArrowRight className="w-3 h-3 text-ink-muted" aria-hidden="true" />
              </Link>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {selectedPrompt && (
              <button
                type="button"
                onClick={() => openVersionEditor()}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New Version</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowNewPrompt(true)}
              className="btn-primary px-3 py-1.5 text-xs"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Prompt</span>
            </button>
          </div>
        </div>

        {/* Empty State */}
        {!loading && !selectedPrompt ? (
          <div className="panel-elevated p-12 text-center space-y-3">
            <FileCode2 className="w-8 h-8 text-accent mx-auto" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">No prompts created yet</h2>
            <p className="text-xs text-ink-secondary max-w-md mx-auto">
              Create your first prompt to version immutable templates, compare diffs, and gate deployments against golden datasets.
            </p>
            <button
              type="button"
              onClick={() => setShowNewPrompt(true)}
              className="btn-primary px-4 py-2 text-xs mt-2"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create First Prompt</span>
            </button>
          </div>
        ) : (
          selectedPrompt && (
            <div className="panel-elevated grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line min-h-[580px]">
              {/* Left 4 Cols: Prompt Registry Navigator */}
              <div className="lg:col-span-4 flex flex-col">
                <div className="p-5 border-b border-line space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-ink truncate">
                      {selectedPrompt.name}
                    </h2>
                    <span className="font-mono text-[10px] text-ink-muted shrink-0">
                      {selectedPrompt.slug}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {selectedPrompt.description || "Immutable prompt template lineage."}
                  </p>
                </div>

                <div className="px-4 py-2.5 bg-subtle border-b border-line flex items-center justify-between">
                  <span className="eyebrow-label text-ink-secondary flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
                    <span>Version History</span>
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    {selectedPrompt.versions?.length || 0} versions
                  </span>
                </div>

                {!selectedPrompt.versions || selectedPrompt.versions.length === 0 ? (
                  <div className="p-6 text-xs text-ink-muted text-center">
                    No versions yet. Click &quot;New Version&quot; to author a template.
                  </div>
                ) : (
                  <ul className="divide-y divide-line max-h-[620px] overflow-y-auto">
                    {selectedPrompt.versions.map((ver: PromptVersionRecord) => {
                      const isInspecting = inspectedVersion?.id === ver.id;
                      return (
                        <li
                          key={ver.id}
                          className={`border-l-2 transition-colors ${
                            isInspecting
                              ? "border-accent bg-subtle"
                              : "border-transparent hover:bg-subtle/45"
                          }`}
                        >
                          <button
                            type="button"
                            aria-pressed={isInspecting}
                            onClick={() => setSelectedVersionId(ver.id)}
                            className="w-full text-left px-4 pt-3.5 pb-2 block"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-semibold text-xs text-ink">
                                  {ver.version_label}
                                </span>
                                {ver.is_published && (
                                  <StatusBadge tone="viridian">
                                    <CheckCircle2 className="w-2.5 h-2.5 mr-0.5" aria-hidden="true" />
                                    Published
                                  </StatusBadge>
                                )}
                              </div>
                              <span className="text-[11px] text-ink-muted font-mono tabular-nums shrink-0">
                                {new Date(ver.created_at).toLocaleDateString()}
                              </span>
                            </div>

                            <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                              {ver.change_summary}
                            </p>
                          </button>

                          <div className="px-4 pb-3 pt-1 flex items-center justify-between gap-2 text-[10px] text-ink-muted font-mono">
                            <span className="truncate">
                              {(ver.content_hash || "").slice(0, 10)} · {ver.author_email}
                            </span>
                            {!ver.is_published && (
                              <button
                                type="button"
                                onClick={() => setPromoteCandidate(ver)}
                                className="font-sans text-[11px] font-medium text-accent hover:underline shrink-0"
                              >
                                Promote to Production
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Right 8 Cols: Studio Workbench */}
              <div className="lg:col-span-8 flex flex-col">
                {/* Workbench Switcher Header */}
                <div className="px-5 py-3 border-b border-line bg-surface flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Prompt workbench views"
                    className="inline-flex items-center border border-line-control bg-canvas rounded-[4px] p-0.5 text-xs"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={workbenchTab === "template"}
                      onClick={() => setWorkbenchTab("template")}
                      className={`px-3 py-1 rounded-[3px] transition-colors ${
                        workbenchTab === "template"
                          ? "bg-primary-bg text-primary-fg font-medium"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      Template &amp; Variables
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={workbenchTab === "diff"}
                      disabled={(selectedPrompt.versions?.length ?? 0) < 2}
                      onClick={() => setWorkbenchTab("diff")}
                      className={`px-3 py-1 rounded-[3px] transition-colors disabled:opacity-45 ${
                        workbenchTab === "diff"
                          ? "bg-primary-bg text-primary-fg font-medium"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      Compare Versions
                    </button>
                  </div>

                  <div className="flex items-center flex-wrap gap-2">
                    {inspectedVersion && !inspectedVersion.is_published && (
                      <button
                        type="button"
                        onClick={() => setPromoteCandidate(inspectedVersion)}
                        className="btn-accent px-3 py-1.5 text-xs"
                      >
                        Promote to Production
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openVersionEditor(inspectedVersion)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Edit as new version
                    </button>
                  </div>
                </div>

                {workbenchTab === "template" ? (
                  <div className="p-5 sm:p-6 space-y-5 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-semibold text-ink uppercase tracking-[0.05em] font-mono">
                          {inspectedVersion?.is_published
                            ? "Production Template"
                            : "Draft Template"}
                        </h3>
                        {inspectedVersion && (
                          <StatusBadge
                            tone={inspectedVersion.is_published ? "viridian" : "neutral"}
                          >
                            {inspectedVersion.version_label}
                          </StatusBadge>
                        )}
                      </div>

                      {inspectedVersion?.prompt_template && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(inspectedVersion.prompt_template);
                            setCopiedTemplate(true);
                            setTimeout(() => setCopiedTemplate(false), 1600);
                          }}
                          className="text-[11px] text-ink-secondary hover:text-ink inline-flex items-center gap-1"
                        >
                          {copiedTemplate ? (
                            <>
                              <Check className="w-3 h-3 text-viridian" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy template</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {inspectedVersion?.system_instruction && (
                      <div className="space-y-1.5">
                        <span className="eyebrow-label block">System Instruction</span>
                        <pre className="bg-canvas border border-line rounded-[3px] p-3.5 text-xs text-ink-secondary font-mono whitespace-pre-wrap leading-relaxed">
                          {inspectedVersion.system_instruction}
                        </pre>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <span className="eyebrow-label block">User / Prompt Body</span>
                      <pre className="bg-code border border-line rounded-[3px] p-4 text-xs text-ink font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-[420px]">
                        {inspectedVersion?.prompt_template || "No prompt template saved yet."}
                      </pre>
                    </div>

                    {/* Extracted Variables & Provenance */}
                    <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center space-x-1 text-ink-secondary">
                          <Braces className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
                          <span>Input Variables:</span>
                        </span>
                        {detectedVars.length > 0 ? (
                          detectedVars.map((v) => (
                            <StatusBadge key={v} tone="mineral">
                              {`{{${v}}}`}
                            </StatusBadge>
                          ))
                        ) : (
                          <span className="text-ink-muted">None detected</span>
                        )}
                      </div>

                      {inspectedVersion && (
                        <span className="font-mono text-[11px] text-ink-muted">
                          SHA-256: {inspectedVersion.content_hash.slice(0, 16)}…
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-5 sm:p-6 space-y-4 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center space-x-2 text-xs font-semibold text-ink">
                          <GitCompare className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                          <span>Version Diff</span>
                        </div>

                        <div
                          role="tablist"
                          aria-label="Diff view layout"
                          className="inline-flex items-center bg-canvas border border-line-control rounded-[4px] p-0.5 text-[11px]"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={diffMode === "unified"}
                            onClick={() => setDiffMode("unified")}
                            className={`px-2 py-0.5 rounded-[3px] transition-colors ${
                              diffMode === "unified"
                                ? "bg-primary-bg text-primary-fg font-medium"
                                : "text-ink-secondary hover:text-ink"
                            }`}
                          >
                            Unified
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={diffMode === "split"}
                            onClick={() => setDiffMode("split")}
                            className={`px-2 py-0.5 rounded-[3px] transition-colors ${
                              diffMode === "split"
                                ? "bg-primary-bg text-primary-fg font-medium"
                                : "text-ink-secondary hover:text-ink"
                            }`}
                          >
                            Split
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 text-xs font-mono">
                        <select
                          value={versionA}
                          onChange={(e) => void handleCompare(e.target.value, versionB)}
                          className="input-field px-2 py-1 text-[11px]"
                          aria-label="Baseline version"
                        >
                          {selectedPrompt.versions?.map((v: PromptVersionRecord) => (
                            <option key={v.id} value={v.id}>
                              {v.version_label}
                            </option>
                          ))}
                        </select>
                        <span className="text-ink-muted" aria-hidden="true">
                          &rarr;
                        </span>
                        <select
                          value={versionB}
                          onChange={(e) => void handleCompare(versionA, e.target.value)}
                          className="input-field px-2 py-1 text-[11px]"
                          aria-label="Candidate version"
                        >
                          {selectedPrompt.versions?.map((v: PromptVersionRecord) => (
                            <option key={v.id} value={v.id}>
                              {v.version_label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {diffMode === "unified" ? (
                      <div className="bg-code border border-line rounded-[3px] font-mono text-xs overflow-x-auto max-h-[460px] py-1">
                        {diffResult?.diff_text ? (
                          diffResult.diff_text.split("\n").map((line: string, i: number) => {
                            const isAdd = line.startsWith("+") && !line.startsWith("+++");
                            const isDel = line.startsWith("-") && !line.startsWith("---");
                            const isMeta =
                              line.startsWith("@@") ||
                              line.startsWith("---") ||
                              line.startsWith("+++");
                            return (
                              <div
                                key={i}
                                className={`flex items-start space-x-3 px-3 py-1 text-[11px] leading-relaxed ${
                                  isAdd
                                    ? "bg-viridian/10 text-viridian border-l-2 border-viridian"
                                    : isDel
                                    ? "bg-carmine/10 text-carmine border-l-2 border-carmine"
                                    : isMeta
                                    ? "text-ink-muted font-medium bg-subtle/40 border-y border-line/50"
                                    : "text-ink-secondary"
                                }`}
                              >
                                <span className="select-none text-ink-muted w-6 text-right shrink-0 tabular-nums">
                                  {i + 1}
                                </span>
                                <span className="whitespace-pre-wrap">{line || " "}</span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-ink-muted py-10 text-center">
                            Select two distinct versions to inspect differences.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="border border-line bg-code rounded-[3px] grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-line text-[11px] font-mono">
                        <div className="p-3.5 space-y-2 overflow-x-auto max-h-[460px]">
                          <div className="text-[10px] uppercase tracking-[0.06em] text-carmine pb-1.5 border-b border-line font-semibold">
                            Baseline · {versionAObj?.version_label}
                          </div>
                          <pre className="whitespace-pre-wrap text-ink leading-relaxed">
                            {versionAObj?.prompt_template || "—"}
                          </pre>
                        </div>
                        <div className="p-3.5 space-y-2 overflow-x-auto max-h-[460px]">
                          <div className="text-[10px] uppercase tracking-[0.06em] text-viridian pb-1.5 border-b border-line font-semibold">
                            Candidate · {versionBObj?.version_label}
                          </div>
                          <pre className="whitespace-pre-wrap text-ink leading-relaxed">
                            {versionBObj?.prompt_template || "—"}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* Confirmation Dialog before Promoting a Prompt Version to Production */}
        <ConfirmDialog
          open={promoteCandidate !== null}
          onClose={() => setPromoteCandidate(null)}
          onConfirm={() => void handleConfirmPromote()}
          title="Promote Version to Production?"
          description="Requests bound to the production alias will resolve to this template immediately."
          confirmLabel="Confirm Promotion"
          tone="accent"
          loading={promoting}
        >
          {promoteCandidate && (
            <div className="p-3.5 bg-canvas border border-line rounded-[3px] text-xs space-y-2">
              <div className="flex items-start gap-2 text-ochre">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Promoting{" "}
                  <strong className="font-mono text-ink">
                    {promoteCandidate.version_label}
                  </strong>{" "}
                  replaces{" "}
                  <strong className="font-mono text-ink">
                    {activeProductionVersion?.version_label || "unassigned"}
                  </strong>
                  .
                </span>
              </div>
              <div className="text-[11px] text-ink-secondary font-mono">
                SHA: {promoteCandidate.content_hash.slice(0, 16)} ·{" "}
                {promoteCandidate.change_summary}
              </div>
            </div>
          )}
        </ConfirmDialog>

        {/* Modal: New Prompt */}
        <Modal
          open={showNewPrompt}
          onClose={() => setShowNewPrompt(false)}
          title="Create Prompt"
          size="md"
        >
          <form onSubmit={handleCreatePrompt} className="space-y-3.5">
            <div>
              <label
                htmlFor={promptNameId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Name
              </label>
              <input
                id={promptNameId}
                type="text"
                required
                value={newPromptName}
                onChange={(e) => setNewPromptName(e.target.value)}
                placeholder="Customer Support Copilot"
                className="input-field w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor={promptDescId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Description
              </label>
              <input
                id={promptDescId}
                type="text"
                value={newPromptDesc}
                onChange={(e) => setNewPromptDesc(e.target.value)}
                placeholder="System instruction for ticket triage"
                className="input-field w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewPrompt(false)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary px-4 py-1.5 text-xs"
              >
                {saving ? "Creating..." : "Create"}
              </button>
            </div>
          </form>
        </Modal>

        {/* Modal: New Version Studio */}
        <Modal
          open={showNewVersion}
          onClose={() => setShowNewVersion(false)}
          title={`New Version — ${selectedPrompt?.name || "Prompt"}`}
          size="2xl"
        >
          <form onSubmit={handleCreateVersion} className="space-y-3.5">
            <div>
              <label
                htmlFor={verSystemId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                System Instruction (optional)
              </label>
              <textarea
                id={verSystemId}
                rows={2}
                value={newSystemInstruction}
                onChange={(e) => setNewSystemInstruction(e.target.value)}
                placeholder="Optional immutable system guardrail..."
                className="input-field w-full p-2.5 text-xs font-mono leading-relaxed"
              />
            </div>

            <div>
              <label
                htmlFor={verTemplateId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Prompt Template
              </label>
              <textarea
                id={verTemplateId}
                rows={7}
                required
                value={newTemplate}
                onChange={(e) => setNewTemplate(e.target.value)}
                placeholder="Enter prompt template with {{variable}} placeholders..."
                className="input-field w-full p-3 text-xs font-mono leading-relaxed"
              />
              {editorPreviewVars.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span className="text-[10px] font-mono text-ink-muted">Detected:</span>
                  {editorPreviewVars.map((v) => (
                    <StatusBadge key={v} tone="mineral">
                      {`{{${v}}}`}
                    </StatusBadge>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={verLabelId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Version Label (optional)
                </label>
                <input
                  id={verLabelId}
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="e.g. v2.1.0"
                  className="input-field w-full px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor={verSummaryId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Change Summary
                </label>
                <input
                  id={verSummaryId}
                  type="text"
                  required
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Tighten output formatting rules"
                  className="input-field w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 text-xs text-ink-secondary">
              <input
                id={verPublishId}
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="border-line-control"
              />
              <label htmlFor={verPublishId} className="cursor-pointer">
                Publish as active production version immediately (requires Owner or Admin role)
              </label>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewVersion(false)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary px-4 py-1.5 text-xs"
              >
                <Send className="w-3 h-3" aria-hidden="true" />
                <span>{saving ? "Saving..." : "Save Version"}</span>
              </button>
            </div>
          </form>
        </Modal>
      </main>
    </>
  );
}
