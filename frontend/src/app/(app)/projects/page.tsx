"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { API_BASE_URL, api } from "@/lib/api";
import {
  Check,
  CheckCircle2,
  Copy,
  FolderKanban,
  Key,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

export default function ProjectsPage() {
  const { projects, activeProject, setActiveProject, refreshProjects } = useProject();
  const [selectedProject, setSelectedProject] = useState<any | null>(null);
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [showCreateProj, setShowCreateProj] = useState(false);
  const [showCreateKey, setShowCreateKey] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjSlug, setNewProjSlug] = useState("");
  const [newKeyName, setNewKeyName] = useState("Production Key");
  const [mintedRawKey, setMintedRawKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);
  const [testingPing, setTestingPing] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadKeys = useCallback(async (projId: string) => {
    try {
      const keys = await api.getProjectKeys(projId);
      setApiKeys(Array.isArray(keys) ? keys : []);
    } catch {
      setApiKeys([]);
    }
  }, []);

  useEffect(() => {
    const target = selectedProject || activeProject || projects[0] || null;
    if (target) {
      setSelectedProject(target);
      loadKeys(target.id);
    }
  }, [activeProject, projects, loadKeys, selectedProject]);

  const handleSelectProject = (proj: any) => {
    setSelectedProject(proj);
    setActiveProject(proj);
    loadKeys(proj.id);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const proj = await api.createProject({
        name: newProjName,
        slug: newProjSlug || newProjName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        description: "Workspace project",
      });
      setShowCreateProj(false);
      setNewProjName("");
      setNewProjSlug("");
      await refreshProjects();
      setSelectedProject(proj);
      setActiveProject(proj);
      await loadKeys(proj.id);
      setNotice({ type: "success", text: `Project "${proj.name}" created.` });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to create project." });
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setNotice(null);
    try {
      const keyData = await api.createProjectKey(selectedProject.id, newKeyName);
      setMintedRawKey(keyData.raw_key);
      await loadKeys(selectedProject.id);
      setNotice({ type: "success", text: `API Key "${keyData.name}" generated.` });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to create API key." });
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!selectedProject) return;
    setNotice(null);
    try {
      await api.revokeProjectKey(selectedProject.id, keyId);
      await loadKeys(selectedProject.id);
      setNotice({ type: "success", text: "API Key revoked." });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to revoke API key." });
    }
  };

  const handleSendTestPing = async () => {
    if (!selectedProject) return;
    setTestingPing(true);
    setNotice(null);
    try {
      const trace = await api.sendTestEvent(selectedProject.id);
      setNotice({
        type: "success",
        text: `Test trace received (${trace.id.slice(0, 8)}..., ${trace.latency_ms}ms). Open Traces to inspect it.`,
      });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to send test trace." });
    } finally {
      setTestingPing(false);
    }
  };

  const quickstartSnippet = `from veritas import Veritas

client = Veritas(
    api_key="${mintedRawKey || "vai_live_your_api_key"}",
    base_url="${API_BASE_URL}"
)

with client.trace(name="${selectedProject?.slug || "my-app"}") as span:
    span.log_input({"prompt": "Summarize quarterly report"})
    span.log_output("Quarterly revenue rose 14% YoY.")
    span.log_tokens(input_tokens=28, output_tokens=12)`;

  return (
    <>
      <Header
        title="Projects & API Keys"
        subtitle="Manage workspace projects, ingestion keys, and SDK integration"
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
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice.text}</span>
            </div>
            <button onClick={() => setNotice(null)} aria-label="Dismiss">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Projects List (4 cols) */}
          <div className="lg:col-span-4 surface-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-ink flex items-center space-x-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-ink-muted" />
                <span>Projects ({projects.length})</span>
              </h2>
              <button
                onClick={() => setShowCreateProj(true)}
                className="btn-primary text-[11px] px-2.5 py-1 inline-flex items-center space-x-1"
              >
                <Plus className="w-3 h-3" />
                <span>New</span>
              </button>
            </div>

            <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
              {projects.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-muted border border-line rounded-lg bg-canvas">
                  No projects yet. Create your first project to get an API key.
                </div>
              ) : (
                projects.map((p) => {
                  const isSelected = selectedProject?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleSelectProject(p)}
                      className={`w-full text-left p-3 rounded-lg border text-xs transition-colors block ${
                        isSelected
                          ? "border-line-strong bg-subtle"
                          : "border-line bg-canvas hover:bg-subtle/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-ink truncate">{p.name}</span>
                        {isSelected && (
                          <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-ink-muted block mt-0.5 truncate">
                        {p.slug}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Project Keys & Integration (8 cols) */}
          <div className="lg:col-span-8 surface-card p-5 space-y-6">
            {selectedProject ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
                  <div>
                    <h2 className="text-sm font-semibold text-ink">
                      {selectedProject.name} · API Keys
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Authenticate trace ingestion requests with a scoped key.
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={handleSendTestPing}
                      disabled={testingPing}
                      className="btn-secondary text-xs px-3 py-1.5 inline-flex items-center space-x-1.5 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${testingPing ? "animate-spin" : ""}`} />
                      <span>{testingPing ? "Sending..." : "Send Test Trace"}</span>
                    </button>
                    <button
                      onClick={() => {
                        setMintedRawKey(null);
                        setShowCreateKey(true);
                      }}
                      className="btn-primary text-xs px-3 py-1.5 inline-flex items-center space-x-1.5"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>Create Key</span>
                    </button>
                  </div>
                </div>

                {/* API Keys Table */}
                <div className="border border-line rounded-lg overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-subtle/60 text-ink-muted border-b border-line">
                      <tr>
                        <th className="py-2.5 px-3 font-medium">Key Name</th>
                        <th className="py-2.5 px-3 font-medium">Prefix</th>
                        <th className="py-2.5 px-3 font-medium">Status</th>
                        <th className="py-2.5 px-3 font-medium">Last Used</th>
                        <th className="py-2.5 px-3 font-medium text-right">Revoke</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line font-mono text-xs">
                      {apiKeys.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-ink-muted font-sans">
                            No API keys created for this project yet.
                          </td>
                        </tr>
                      ) : (
                        apiKeys.map((k) => (
                          <tr key={k.id} className="hover:bg-subtle/30">
                            <td className="py-2.5 px-3 font-sans font-medium text-ink">
                              {k.name}
                            </td>
                            <td className="py-2.5 px-3 text-ink-secondary">{k.key_prefix}...</td>
                            <td className="py-2.5 px-3">
                              {k.is_active ? (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                  ACTIVE
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                  REVOKED
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-ink-muted text-[11px] font-sans">
                              {k.last_used_at
                                ? new Date(k.last_used_at).toLocaleString()
                                : "Never"}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {k.is_active && (
                                <button
                                  onClick={() => handleRevokeKey(k.id)}
                                  className="text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-subtle transition-colors"
                                  title="Revoke Key"
                                  aria-label="Revoke API Key"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* SDK Integration Quickstart */}
                <div className="pt-4 border-t border-line space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-semibold text-ink">SDK Integration</h3>
                      <p className="text-[11px] text-ink-muted">
                        Endpoint: <span className="font-mono">{API_BASE_URL}</span>
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(quickstartSnippet);
                        setCopiedSdk(true);
                        setTimeout(() => setCopiedSdk(false), 1800);
                      }}
                      className="btn-secondary text-[11px] px-2.5 py-1 inline-flex items-center space-x-1"
                    >
                      {copiedSdk ? (
                        <>
                          <Check className="w-3 h-3 text-accent" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Snippet</span>
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="bg-code border border-line rounded-lg p-3.5 text-xs font-mono text-ink-secondary overflow-x-auto leading-relaxed">
                    {quickstartSnippet}
                  </pre>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-xs text-ink-muted">
                Select or create a project to manage keys.
              </div>
            )}
          </div>
        </div>

        {/* Modal: Create Project */}
        {showCreateProj && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="surface-card p-6 max-w-md w-full space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">New Project</h3>
                <button onClick={() => setShowCreateProj(false)} className="text-ink-muted hover:text-ink">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateProject} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Project Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newProjName}
                    onChange={(e) => {
                      setNewProjName(e.target.value);
                      setNewProjSlug(
                        e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-")
                      );
                    }}
                    placeholder="Customer Support Copilot"
                    className="input-field w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Slug
                  </label>
                  <input
                    type="text"
                    required
                    value={newProjSlug}
                    onChange={(e) => setNewProjSlug(e.target.value)}
                    className="input-field w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateProj(false)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary px-4 py-1.5 text-xs">
                    Create
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Create API Key */}
        {showCreateKey && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="surface-card p-6 max-w-md w-full space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">Create API Key</h3>
                <button onClick={() => setShowCreateKey(false)} className="text-ink-muted hover:text-ink">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {!mintedRawKey ? (
                <form onSubmit={handleCreateKey} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Key Description
                    </label>
                    <input
                      type="text"
                      required
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      placeholder="Production Backend Key"
                      className="input-field w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex justify-end space-x-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateKey(false)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary px-4 py-1.5 text-xs">
                      Generate Key
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs text-emerald-500">
                    Key created. Copy it now—it will not be displayed in full again.
                  </div>
                  <div className="p-3 bg-code border border-line rounded-lg font-mono text-xs text-ink break-all select-all flex items-center justify-between">
                    <span>{mintedRawKey}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(mintedRawKey);
                        setCopiedKey(true);
                        setTimeout(() => setCopiedKey(false), 1800);
                      }}
                      className="ml-2 btn-secondary p-1.5 shrink-0"
                    >
                      {copiedKey ? (
                        <Check className="w-3.5 h-3.5 text-accent" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <button
                    onClick={() => setShowCreateKey(false)}
                    className="btn-primary w-full py-2 text-xs"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
