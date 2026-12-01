"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { API_BASE_URL, api } from "@/lib/api";
import {
  Check,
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
  const { toast } = useToast();
  const [selectedProject, setSelectedProject] = useState<any | null>(null);
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [showCreateProj, setShowCreateProj] = useState(false);
  const [showCreateKey, setShowCreateKey] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjSlug, setNewProjSlug] = useState("");
  const [newKeyName, setNewKeyName] = useState("Production Key");
  const [mintedRawKey, setMintedRawKey] = useState<string | null>(null);
  const [sdkLang, setSdkLang] = useState<"python" | "typescript" | "curl">("python");
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);
  const [testingPing, setTestingPing] = useState(false);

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
      toast({ title: `Project "${proj.name}" created`, tone: "success" });
    } catch (err: any) {
      toast({
        title: "Failed to create project",
        description: err.message,
        tone: "error",
      });
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const keyData = await api.createProjectKey(selectedProject.id, newKeyName);
      setMintedRawKey(keyData.raw_key);
      await loadKeys(selectedProject.id);
      toast({ title: `API key "${keyData.name}" generated`, tone: "success" });
    } catch (err: any) {
      toast({
        title: "Failed to create API key",
        description: err.message,
        tone: "error",
      });
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!selectedProject) return;
    try {
      await api.revokeProjectKey(selectedProject.id, keyId);
      await loadKeys(selectedProject.id);
      toast({ title: "API key revoked", tone: "info" });
    } catch (err: any) {
      toast({
        title: "Failed to revoke API key",
        description: err.message,
        tone: "error",
      });
    }
  };

  const handleSendTestPing = async () => {
    if (!selectedProject) return;
    setTestingPing(true);
    try {
      const trace = await api.sendTestEvent(selectedProject.id);
      toast({
        title: `Test trace received (${trace.latency_ms}ms)`,
        description: `Trace ${trace.id.slice(0, 8)}... logged to ${selectedProject.name}`,
        tone: "success",
      });
    } catch (err: any) {
      toast({
        title: "Test trace failed",
        description: err.message,
        tone: "error",
      });
    } finally {
      setTestingPing(false);
    }
  };

  const effectiveKey = mintedRawKey || "vai_live_your_api_key";
  const featureSlug = selectedProject?.slug || "my-app";

  const quickstartSnippet =
    sdkLang === "python"
      ? `from veritas import Veritas

client = Veritas(
    api_key="${effectiveKey}",
    base_url="${API_BASE_URL}"
)

with client.trace(name="${featureSlug}") as span:
    span.log_input({"prompt": "Summarize quarterly report"})
    span.log_output("Quarterly revenue rose 14% YoY.")
    span.log_tokens(input_tokens=28, output_tokens=12)`
      : sdkLang === "typescript"
      ? `import { Veritas } from "@veritas-ai/sdk";

const client = new Veritas({
  apiKey: "${effectiveKey}",
  baseUrl: "${API_BASE_URL}"
});

await client.trace("${featureSlug}", async (span) => {
  span.logInput({ prompt: "Summarize quarterly report" });
  span.logOutput("Quarterly revenue rose 14% YoY.");
  span.logTokens(28, 12);
});`
      : `curl -X POST "${API_BASE_URL}/traces/ingest" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${effectiveKey}" \\
  -d '{
    "feature_name": "${featureSlug}",
    "input_payload": {"prompt": "Summarize quarterly report"},
    "output_text": "Quarterly revenue rose 14% YoY.",
    "input_tokens": 28,
    "output_tokens": 12,
    "latency_ms": 145
  }'`;

  return (
    <>
      <Header
        title="Projects & API Keys"
        subtitle="Manage workspace projects, ingestion keys, and SDK integration"
      />

      <main className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Projects List (4 cols) */}
          <div className="lg:col-span-4 surface-card p-5 space-y-4 animate-enter">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-ink flex items-center space-x-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-cobalt" />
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

            <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-0.5">
              {projects.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-muted border border-line rounded-xl bg-canvas">
                  No projects yet. Create your first project to get an API key.
                </div>
              ) : (
                projects.map((p) => {
                  const isSelected = selectedProject?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleSelectProject(p)}
                      className={`relative w-full text-left p-3 rounded-xl border text-xs transition-colors block ${
                        isSelected
                          ? "border-line-strong bg-subtle"
                          : "border-line bg-canvas hover:bg-subtle/40"
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] bg-accent rounded-r-full" />
                      )}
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
          <div className="lg:col-span-8 surface-card p-5 space-y-6 animate-enter-1">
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
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${testingPing ? "animate-spin text-accent" : ""}`}
                      />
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
                <div className="border border-line rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-subtle/60 text-ink-muted border-b border-line">
                      <tr>
                        <th className="py-2.5 px-3.5 font-medium">Key Name</th>
                        <th className="py-2.5 px-3.5 font-medium">Prefix</th>
                        <th className="py-2.5 px-3.5 font-medium">Status</th>
                        <th className="py-2.5 px-3.5 font-medium">Last Used</th>
                        <th className="py-2.5 px-3.5 font-medium text-right">Revoke</th>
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
                            <td className="py-2.5 px-3.5 font-sans font-medium text-ink">
                              {k.name}
                            </td>
                            <td className="py-2.5 px-3.5 text-ink-secondary">{k.key_prefix}...</td>
                            <td className="py-2.5 px-3.5">
                              {k.is_active ? (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sage/10 text-sage border border-sage/25">
                                  ACTIVE
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-berry/10 text-berry border border-berry/25">
                                  REVOKED
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 text-ink-muted text-[11px] font-sans">
                              {k.last_used_at
                                ? new Date(k.last_used_at).toLocaleString()
                                : "Never"}
                            </td>
                            <td className="py-2.5 px-3.5 text-right">
                              {k.is_active && (
                                <button
                                  onClick={() => handleRevokeKey(k.id)}
                                  className="text-berry hover:opacity-80 p-1 rounded hover:bg-subtle transition-colors"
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

                {/* SDK Integration Quickstart (Python / TS / cURL) */}
                <div className="pt-4 border-t border-line space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold text-ink">SDK Integration</h3>
                      <p className="text-[11px] text-ink-muted">
                        Endpoint: <span className="font-mono">{API_BASE_URL}</span>
                      </p>
                    </div>

                    <div className="flex items-center space-x-2">
                      <div className="flex items-center bg-canvas border border-line rounded-lg p-0.5 text-[11px]">
                        {(["python", "typescript", "curl"] as const).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => setSdkLang(lang)}
                            className={`px-2 py-1 rounded-md font-medium capitalize transition-colors ${
                              sdkLang === lang
                                ? "bg-primary-bg text-primary-fg shadow-sm"
                                : "text-ink-muted hover:text-ink"
                            }`}
                          >
                            {lang === "curl" ? "cURL" : lang}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(quickstartSnippet);
                          setCopiedSdk(true);
                          toast({ title: "SDK snippet copied", tone: "success" });
                          setTimeout(() => setCopiedSdk(false), 1800);
                        }}
                        className="btn-secondary text-[11px] px-2.5 py-1 inline-flex items-center space-x-1"
                      >
                        {copiedSdk ? (
                          <>
                            <Check className="w-3 h-3 text-sage" />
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
                  </div>

                  <pre className="bg-code border border-line rounded-xl p-4 text-xs font-mono text-ink-secondary overflow-x-auto leading-relaxed">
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-panel">
            <div className="animate-modal surface-card p-6 max-w-md w-full space-y-4 shadow-2xl border-line-strong">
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-panel">
            <div className="animate-modal surface-card p-6 max-w-md w-full space-y-4 shadow-2xl border-line-strong">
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
                  <div className="p-3 bg-sage/10 border border-sage/25 rounded-lg text-xs text-sage">
                    Key created. Copy it now—it will not be displayed in full again.
                  </div>
                  <div className="p-3 bg-code border border-line rounded-lg font-mono text-xs text-ink break-all select-all flex items-center justify-between">
                    <span>{mintedRawKey}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(mintedRawKey);
                        setCopiedKey(true);
                        toast({ title: "API key copied", tone: "success" });
                        setTimeout(() => setCopiedKey(false), 1800);
                      }}
                      className="ml-2 btn-secondary p-1.5 shrink-0"
                    >
                      {copiedKey ? (
                        <Check className="w-3.5 h-3.5 text-sage" />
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
