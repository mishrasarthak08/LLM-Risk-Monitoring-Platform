"use client";

import React, { useCallback, useEffect, useId, useState } from "react";
import { Header } from "@/components/layout/Header";
import { ProjectItem, useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { Modal } from "@/components/ui/Modal";
import { API_BASE_URL, APIKeyRecord, api, getErrorMessage } from "@/lib/api";
import {
  Check,
  CheckCircle2,
  Copy,
  FolderKanban,
  Key,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";

export default function ProjectsPage() {
  const { projects, activeProject, setActiveProject, refreshProjects } = useProject();
  const { toast } = useToast();
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [apiKeys, setApiKeys] = useState<APIKeyRecord[]>([]);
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

  const projNameId = useId();
  const projSlugId = useId();
  const keyDescId = useId();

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

  const handleSelectProject = (proj: ProjectItem) => {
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
    } catch (err: unknown) {
      toast({
        title: "Failed to create project",
        description: getErrorMessage(err),
        tone: "error",
      });
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const keyData = await api.createProjectKey(selectedProject.id, newKeyName);
      setMintedRawKey(keyData.raw_key ?? null);
      await loadKeys(selectedProject.id);
      toast({ title: `API key "${keyData.name}" generated`, tone: "success" });
    } catch (err: unknown) {
      toast({
        title: "Failed to create API key",
        description: getErrorMessage(err),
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
    } catch (err: unknown) {
      toast({
        title: "Failed to revoke API key",
        description: getErrorMessage(err),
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
    } catch (err: unknown) {
      toast({
        title: "Test trace failed",
        description: getErrorMessage(err),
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

      <main className="p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
        <div className="border border-line bg-surface grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
          {/* Left 4 cols: Projects List */}
          <div className="lg:col-span-4 flex flex-col">
            <div className="px-4 py-3 border-b border-line bg-subtle flex items-center justify-between">
              <h2 className="text-xs font-semibold text-ink flex items-center space-x-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-mineral" aria-hidden="true" />
                <span>Projects ({projects.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateProj(true)}
                className="btn-primary text-[11px] px-2.5 py-1 inline-flex items-center space-x-1"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>New</span>
              </button>
            </div>

            <div className="divide-y divide-line max-h-[580px] overflow-y-auto">
              {projects.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-muted">
                  No projects yet. Create your first project to get an API key.
                </div>
              ) : (
                projects.map((p) => {
                  const isSelected = selectedProject?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectProject(p)}
                      className={`w-full text-left p-3.5 text-xs transition-colors block border-l-2 ${
                        isSelected
                          ? "border-accent bg-subtle"
                          : "border-transparent hover:bg-subtle/45"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-ink truncate">{p.name}</span>
                        {isSelected && (
                          <span className="w-1.5 h-1.5 bg-accent shrink-0" aria-hidden="true" />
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

          {/* Right 8 cols: Project Keys & SDK Integration */}
          <div className="lg:col-span-8 divide-y divide-line">
            {selectedProject ? (
              <>
                <div className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-sm font-semibold text-ink">
                        {selectedProject.name} · API Keys
                      </h2>
                      <p className="text-xs text-ink-secondary mt-0.5">
                        Authenticate trace ingestion requests with a scoped key.
                      </p>
                    </div>
                    <div className="flex items-center flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleSendTestPing}
                        disabled={testingPing}
                        className="btn-secondary text-xs px-3 py-1.5 inline-flex items-center space-x-1.5 disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${testingPing ? "animate-spin text-accent" : ""}`}
                          aria-hidden="true"
                        />
                        <span>{testingPing ? "Sending..." : "Send Test Trace"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMintedRawKey(null);
                          setShowCreateKey(true);
                        }}
                        className="btn-primary text-xs px-3 py-1.5 inline-flex items-center space-x-1.5"
                      >
                        <Key className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Create Key</span>
                      </button>
                    </div>
                  </div>

                  {/* API Keys Table */}
                  <div className="border border-line overflow-x-auto">
                    <table className="w-full text-left text-[11px] sm:text-xs">
                      <thead className="bg-subtle text-ink-secondary border-b border-line font-mono text-[10px] uppercase tracking-[0.06em]">
                        <tr>
                          <th className="py-2 px-2 sm:px-3.5 font-medium">Key Name</th>
                          <th className="py-2 px-2 sm:px-3.5 font-medium">Prefix</th>
                          <th className="py-2 px-2 sm:px-3.5 font-medium">Status</th>
                          <th className="hidden sm:table-cell py-2 px-3.5 font-medium">Last Used</th>
                          <th className="py-2 px-2 sm:px-3.5 font-medium text-right">Revoke</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line font-mono text-[11px] sm:text-xs">
                        {apiKeys.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-ink-muted font-sans">
                              No API keys created for this project yet.
                            </td>
                          </tr>
                        ) : (
                          apiKeys.map((k) => (
                            <tr key={k.id} className="hover:bg-subtle/35">
                              <td className="py-2.5 px-2 sm:px-3.5 font-sans font-medium text-ink max-w-[115px] sm:max-w-none">
                                {k.name}
                              </td>
                              <td className="py-2.5 px-2 sm:px-3.5 text-ink-secondary whitespace-nowrap">
                                {k.key_prefix}...
                              </td>
                              <td className="py-2.5 px-2 sm:px-3.5 whitespace-nowrap">
                                {k.is_active ? (
                                  <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-viridian/10 text-viridian border border-viridian/30">
                                    <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                                    <span>ACTIVE</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] bg-carmine/10 text-carmine border border-carmine/30">
                                    <XCircle className="w-2.5 h-2.5" aria-hidden="true" />
                                    <span>REVOKED</span>
                                  </span>
                                )}
                              </td>
                              <td className="hidden sm:table-cell py-2.5 px-3.5 text-ink-muted text-[11px] font-sans tabular-nums">
                                {k.last_used_at
                                  ? new Date(k.last_used_at).toLocaleString()
                                  : "Never"}
                              </td>
                              <td className="py-2.5 px-2 sm:px-3.5 text-right whitespace-nowrap">
                                {k.is_active && (
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeKey(k.id)}
                                    className="text-carmine hover:opacity-80 p-1 rounded hover:bg-subtle transition-colors"
                                    title="Revoke Key"
                                    aria-label="Revoke API Key"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* SDK Integration Quickstart */}
                <div className="p-5 sm:p-6 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold text-ink">SDK Integration</h3>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        Endpoint: <span className="font-mono">{API_BASE_URL}</span>
                      </p>
                    </div>

                    <div className="flex items-center flex-wrap gap-2">
                      <div
                        role="group"
                        aria-label="SDK language"
                        className="inline-flex items-center bg-canvas border border-line-control rounded p-0.5 text-[11px]"
                      >
                        {(["python", "typescript", "curl"] as const).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            aria-pressed={sdkLang === lang}
                            onClick={() => setSdkLang(lang)}
                            className={`px-2 py-1 rounded-[3px] font-medium capitalize transition-colors ${
                              sdkLang === lang
                                ? "bg-primary-bg text-primary-fg"
                                : "text-ink-secondary hover:text-ink"
                            }`}
                          >
                            {lang === "curl" ? "cURL" : lang}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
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
                            <Check className="w-3 h-3 text-viridian" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            <span>Copy Snippet</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <pre className="bg-code border border-line p-4 text-xs font-mono text-ink overflow-x-auto leading-relaxed">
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
        <Modal
          open={showCreateProj}
          onClose={() => setShowCreateProj(false)}
          title="New Project"
          size="md"
        >
          <form onSubmit={handleCreateProject} className="space-y-3.5">
            <div>
              <label
                htmlFor={projNameId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Project Name
              </label>
              <input
                id={projNameId}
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
              <label
                htmlFor={projSlugId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Slug
              </label>
              <input
                id={projSlugId}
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
        </Modal>

        {/* Modal: Create API Key */}
        <Modal
          open={showCreateKey}
          onClose={() => setShowCreateKey(false)}
          title="Create API Key"
          size="md"
        >
          {!mintedRawKey ? (
            <form onSubmit={handleCreateKey} className="space-y-4">
              <div>
                <label
                  htmlFor={keyDescId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Key Description
                </label>
                <input
                  id={keyDescId}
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
              <div className="p-3 bg-viridian/10 border border-viridian/30 text-xs text-viridian flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Key created. Copy it now—it will not be displayed in full again.</span>
              </div>
              <div className="p-3 bg-code border border-line font-mono text-xs text-ink break-all select-all flex items-center justify-between">
                <span>{mintedRawKey}</span>
                <button
                  type="button"
                  aria-label="Copy generated API key"
                  onClick={() => {
                    navigator.clipboard.writeText(mintedRawKey);
                    setCopiedKey(true);
                    toast({ title: "API key copied", tone: "success" });
                    setTimeout(() => setCopiedKey(false), 1800);
                  }}
                  className="ml-2 btn-secondary p-1.5 shrink-0"
                >
                  {copiedKey ? (
                    <Check className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateKey(false)}
                className="btn-primary w-full py-2 text-xs"
              >
                Done
              </button>
            </div>
          )}
        </Modal>
      </main>
    </>
  );
}
