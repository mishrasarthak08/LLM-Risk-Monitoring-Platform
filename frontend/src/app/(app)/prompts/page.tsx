"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { api } from "@/lib/api";
import {
  CheckCircle2,
  FileCode2,
  GitCompare,
  History,
  Plus,
  Send,
  X,
} from "lucide-react";

export default function PromptsPage() {
  const { activeProject } = useProject();
  const [prompts, setPrompts] = useState<any[]>([]);
  const [selectedPrompt, setSelectedPrompt] = useState<any | null>(null);
  const [diffResult, setDiffResult] = useState<any | null>(null);
  const [versionA, setVersionA] = useState<string>("");
  const [versionB, setVersionB] = useState<string>("");

  const [showNewPrompt, setShowNewPrompt] = useState(false);
  const [newPromptName, setNewPromptName] = useState("");
  const [newPromptDesc, setNewPromptDesc] = useState("");

  const [showNewVersion, setShowNewVersion] = useState(false);
  const [newTemplate, setNewTemplate] = useState("");
  const [newSummary, setNewSummary] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [publishNow, setPublishNow] = useState(true);

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadPromptDetail = useCallback(async (promptId: string) => {
    const detail = await api.getPromptDetail(promptId);
    setSelectedPrompt(detail);
    const vers = detail.versions || [];
    if (vers.length >= 2) {
      setVersionA(vers[vers.length - 2].id);
      setVersionB(vers[vers.length - 1].id);
      const d = await api.diffPrompts(vers[vers.length - 2].id, vers[vers.length - 1].id);
      setDiffResult(d);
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
    try {
      const data = await api.getPrompts();
      const list = Array.isArray(data) ? data : [];
      setPrompts(list);
      if (list.length > 0) {
        await loadPromptDetail(list[0].id);
      } else {
        setSelectedPrompt(null);
        setDiffResult(null);
      }
    } catch {
      setPrompts([]);
      setSelectedPrompt(null);
    } finally {
      setLoading(false);
    }
  }, [loadPromptDetail]);

  useEffect(() => {
    loadPrompts();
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
    setNotice(null);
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
      setNotice({ type: "success", text: `Prompt "${created.name}" created.` });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to create prompt." });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPrompt) return;
    setSaving(true);
    setNotice(null);
    try {
      await api.createPromptVersion(selectedPrompt.id, {
        prompt_template: newTemplate,
        change_summary: newSummary || "Updated prompt template",
        version_label: newLabel || undefined,
        publish: publishNow,
      });
      setShowNewVersion(false);
      setNewSummary("");
      setNewLabel("");
      await loadPromptDetail(selectedPrompt.id);
      setNotice({ type: "success", text: "New prompt version saved." });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to save version." });
    } finally {
      setSaving(false);
    }
  };

  const handlePublishVersion = async (versionId: string) => {
    if (!selectedPrompt) return;
    setNotice(null);
    try {
      await api.publishPromptVersion(selectedPrompt.id, versionId);
      await loadPromptDetail(selectedPrompt.id);
      setNotice({ type: "success", text: "Production prompt version updated." });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to publish version." });
    }
  };

  const openVersionEditor = () => {
    const active =
      selectedPrompt?.versions?.find((v: any) => v.is_published) ||
      selectedPrompt?.versions?.[0];
    setNewTemplate(active?.prompt_template || "");
    setNewSummary("");
    setNewLabel("");
    setPublishNow(true);
    setShowNewVersion(true);
  };

  const publishedVersion =
    selectedPrompt?.versions?.find((v: any) => v.is_published) ||
    selectedPrompt?.versions?.[0];

  return (
    <>
      <Header
        title="Prompts"
        subtitle="Manage prompt templates, version history, and production rollouts"
      />

      <main className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5">
        {notice && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-center justify-between ${
              notice.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500"
                : "bg-rose-500/10 border-rose-500/20 text-rose-400"
            }`}
          >
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} aria-label="Dismiss">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Top Bar: Prompt Selector + Actions */}
        <div className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 flex-wrap">
            <select
              value={selectedPrompt?.id || ""}
              onChange={(e) => loadPromptDetail(e.target.value)}
              disabled={prompts.length === 0}
              className="input-field px-3 py-1.5 text-xs min-w-[220px]"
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
          </div>

          <div className="flex items-center space-x-2">
            {selectedPrompt && (
              <button
                onClick={openVersionEditor}
                className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center space-x-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Version</span>
              </button>
            )}
            <button
              onClick={() => setShowNewPrompt(true)}
              className="btn-primary px-3 py-1.5 text-xs inline-flex items-center space-x-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Prompt</span>
            </button>
          </div>
        </div>

        {/* Empty State */}
        {!loading && !selectedPrompt ? (
          <div className="surface-card p-12 text-center space-y-3">
            <FileCode2 className="w-8 h-8 text-ink-muted mx-auto" />
            <h2 className="text-sm font-medium text-ink">No prompts created yet</h2>
            <p className="text-xs text-ink-secondary max-w-md mx-auto">
              Create your first prompt to version templates, compare diffs, and run regression tests against golden datasets.
            </p>
            <button
              onClick={() => setShowNewPrompt(true)}
              className="btn-primary px-4 py-2 text-xs inline-flex items-center space-x-1.5 mt-2"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Prompt</span>
            </button>
          </div>
        ) : (
          selectedPrompt && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Version History */}
              <div className="lg:col-span-5 surface-card p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    {selectedPrompt.name}
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">
                    {selectedPrompt.description || "Prompt template collection"}
                  </p>
                </div>

                <div className="pt-3 border-t border-line space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-ink-secondary font-medium">
                    <span className="flex items-center space-x-1.5">
                      <History className="w-3.5 h-3.5 text-ink-muted" />
                      <span>Version History</span>
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {selectedPrompt.versions?.length || 0} versions
                    </span>
                  </div>

                  {!selectedPrompt.versions || selectedPrompt.versions.length === 0 ? (
                    <div className="p-4 rounded-lg border border-line bg-canvas text-xs text-ink-muted text-center">
                      No versions yet. Click &quot;New Version&quot; to write your template.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[540px] overflow-y-auto">
                      {selectedPrompt.versions.map((ver: any) => (
                        <div
                          key={ver.id}
                          className={`p-3 rounded-lg border text-xs transition-colors ${
                            ver.is_published
                              ? "border-accent/40 bg-accent/5"
                              : "border-line bg-canvas"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center space-x-2">
                              <span className="font-mono font-semibold text-ink">
                                {ver.version_label}
                              </span>
                              {ver.is_published && (
                                <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  <span>Published</span>
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-ink-muted font-mono">
                              {new Date(ver.created_at).toLocaleDateString()}
                            </span>
                          </div>

                          <p className="text-[11px] text-ink-secondary mt-1.5">
                            {ver.change_summary}
                          </p>

                          <div className="mt-2.5 pt-2 border-t border-line flex items-center justify-between text-[10px] text-ink-muted font-mono">
                            <span>{(ver.content_hash || "").slice(0, 10)}</span>
                            {!ver.is_published && (
                              <button
                                onClick={() => handlePublishVersion(ver.id)}
                                className="text-[11px] font-sans font-medium text-ink hover:underline"
                              >
                                Promote to Production
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Active Template + Interactive Diff */}
              <div className="lg:col-span-7 space-y-5">
                <div className="surface-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-medium text-ink-secondary">
                      Active Template{" "}
                      {publishedVersion && (
                        <span className="font-mono text-ink ml-1">
                          ({publishedVersion.version_label})
                        </span>
                      )}
                    </h3>
                    <button
                      onClick={openVersionEditor}
                      className="text-xs text-ink-secondary hover:text-ink underline"
                    >
                      Edit as new version
                    </button>
                  </div>

                  <pre className="bg-code border border-line rounded-lg p-4 text-xs text-ink font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto max-h-[300px]">
                    {publishedVersion?.prompt_template || "No prompt template published yet."}
                  </pre>
                </div>

                {/* Diff Viewer */}
                {selectedPrompt.versions?.length >= 2 && (
                  <div className="surface-card p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center space-x-2 text-xs font-medium text-ink">
                        <GitCompare className="w-3.5 h-3.5 text-ink-muted" />
                        <span>Compare Versions</span>
                      </div>

                      <div className="flex items-center space-x-2 text-xs font-mono">
                        <select
                          value={versionA}
                          onChange={(e) => handleCompare(e.target.value, versionB)}
                          className="input-field px-2 py-1 text-[11px]"
                          aria-label="Baseline version"
                        >
                          {selectedPrompt.versions.map((v: any) => (
                            <option key={v.id} value={v.id}>
                              {v.version_label}
                            </option>
                          ))}
                        </select>
                        <span className="text-ink-muted">&rarr;</span>
                        <select
                          value={versionB}
                          onChange={(e) => handleCompare(versionA, e.target.value)}
                          className="input-field px-2 py-1 text-[11px]"
                          aria-label="Candidate version"
                        >
                          {selectedPrompt.versions.map((v: any) => (
                            <option key={v.id} value={v.id}>
                              {v.version_label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="bg-code border border-line rounded-lg p-3 font-mono text-xs overflow-x-auto max-h-[320px] space-y-0.5">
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
                              className={`px-1.5 py-0.5 rounded text-[11px] ${
                                isAdd
                                  ? "bg-emerald-500/10 text-emerald-400"
                                  : isDel
                                  ? "bg-rose-500/10 text-rose-400"
                                  : isMeta
                                  ? "text-ink-muted font-medium"
                                  : "text-ink-secondary"
                              }`}
                            >
                              {line || " "}
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-ink-muted py-3 text-center">
                          Select two distinct versions to view differences.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* Modal: New Prompt */}
        {showNewPrompt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="surface-card p-6 max-w-md w-full space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">Create Prompt</h3>
                <button
                  onClick={() => setShowNewPrompt(false)}
                  className="text-ink-muted hover:text-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreatePrompt} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newPromptName}
                    onChange={(e) => setNewPromptName(e.target.value)}
                    placeholder="Customer Support Copilot"
                    className="input-field w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Description
                  </label>
                  <input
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
            </div>
          </div>
        )}

        {/* Modal: New Version */}
        {showNewVersion && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="surface-card p-6 max-w-2xl w-full space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">
                  New Version — {selectedPrompt?.name}
                </h3>
                <button
                  onClick={() => setShowNewVersion(false)}
                  className="text-ink-muted hover:text-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateVersion} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Prompt Template
                  </label>
                  <textarea
                    rows={8}
                    required
                    value={newTemplate}
                    onChange={(e) => setNewTemplate(e.target.value)}
                    placeholder="Enter system or user prompt template..."
                    className="input-field w-full p-3 text-xs font-mono leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Version Label (optional)
                    </label>
                    <input
                      type="text"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="e.g. v2.1.0"
                      className="input-field w-full px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Change Summary
                    </label>
                    <input
                      type="text"
                      required
                      value={newSummary}
                      onChange={(e) => setNewSummary(e.target.value)}
                      placeholder="Tighten output formatting rules"
                      className="input-field w-full px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <label className="flex items-center space-x-2 text-xs text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishNow}
                    onChange={(e) => setPublishNow(e.target.checked)}
                    className="rounded border-line"
                  />
                  <span>Publish as active production version immediately</span>
                </label>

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
                    className="btn-primary px-4 py-1.5 text-xs inline-flex items-center space-x-1.5"
                  >
                    <Send className="w-3 h-3" />
                    <span>{saving ? "Saving..." : "Save Version"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
