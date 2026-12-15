"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Header } from "@/components/layout/Header";
import { ProjectItem, useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  APIKeyRecord,
  AuditEventRecord,
  AuditVerifyRecord,
  SDK_BASE_URL,
  api,
  getErrorMessage,
} from "@/lib/api";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FolderKanban,
  Key,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";

const ALL_KEY_SCOPES = [
  { id: "traces:write", label: "traces:write", desc: "Ingest telemetry & spans" },
  { id: "traces:read", label: "traces:read", desc: "Query captured traces" },
  { id: "ci:run", label: "ci:run", desc: "Execute CI regression gates" },
] as const;

export default function ProjectsPage() {
  const { projects, activeProject, setActiveProject, refreshProjects } = useProject();
  const { toast } = useToast();
  const [manualProject, setManualProject] = useState<ProjectItem | null>(null);
  const selectedProject =
    manualProject && projects.some((p) => p.id === manualProject.id)
      ? manualProject
      : activeProject || projects[0] || manualProject || null;

  const [panelTab, setPanelTab] = useState<"keys" | "governance">("keys");

  // API Keys state
  const [apiKeys, setApiKeys] = useState<APIKeyRecord[]>([]);
  const [keyFilter, setKeyFilter] = useState<"all" | "active">("active");
  const [keysError, setKeysError] = useState<string | null>(null);
  const [keyPendingRevoke, setKeyPendingRevoke] = useState<APIKeyRecord | null>(null);
  const [revokingKey, setRevokingKey] = useState(false);

  // Modals & Creation state
  const [showCreateProj, setShowCreateProj] = useState(false);
  const [showCreateKey, setShowCreateKey] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjSlug, setNewProjSlug] = useState("");
  const [newKeyName, setNewKeyName] = useState("Production Key");
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>(["traces:write", "traces:read"]);
  const [newKeyExpiryDays, setNewKeyExpiryDays] = useState<string>("90");
  const [mintedRawKey, setMintedRawKey] = useState<string | null>(null);

  // SDK snippet & ping
  const [sdkLang, setSdkLang] = useState<"python" | "typescript" | "curl">("python");
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);
  const [testingPing, setTestingPing] = useState(false);

  // Governance & Cryptographic Audit Ledger state
  const [auditEvents, setAuditEvents] = useState<AuditEventRecord[]>([]);
  const [auditVerification, setAuditVerification] = useState<AuditVerifyRecord | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [downloadingPackage, setDownloadingPackage] = useState(false);

  const projNameId = useId();
  const projSlugId = useId();
  const keyDescId = useId();
  const keyExpId = useId();

  const loadKeys = useCallback(async (projId: string) => {
    setKeysError(null);
    try {
      const keys = await api.getProjectKeys(projId);
      setApiKeys(Array.isArray(keys) ? keys : []);
    } catch (err: unknown) {
      setApiKeys([]);
      setKeysError(getErrorMessage(err, "Failed to load API keys."));
    }
  }, []);

  const loadAuditLedger = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const [eventsRes, verifyRes] = await Promise.allSettled([
        api.getAuditEvents(50, 0),
        api.verifyAuditChain(),
      ]);
      if (eventsRes.status === "fulfilled") {
        setAuditEvents(Array.isArray(eventsRes.value) ? eventsRes.value : []);
      } else {
        setAuditEvents([]);
      }
      if (verifyRes.status === "fulfilled") {
        setAuditVerification(verifyRes.value);
      } else {
        setAuditVerification(null);
      }
    } finally {
      setLoadingAudit(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedProject?.id) return;
    const id = window.setTimeout(() => {
      void loadKeys(selectedProject.id);
      if (panelTab === "governance") {
        void loadAuditLedger();
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [selectedProject?.id, panelTab, loadKeys, loadAuditLedger]);

  const handleSelectProject = (proj: ProjectItem) => {
    setMintedRawKey(null);
    setKeyPendingRevoke(null);
    setAuditVerification(null);
    setManualProject(proj);
    setActiveProject(proj);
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
      setManualProject(proj);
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

  const toggleKeyScope = (scopeId: string) => {
    setNewKeyScopes((prev) => {
      if (prev.includes(scopeId)) {
        if (prev.length === 1) {
          toast({ title: "API key requires at least one scope", tone: "info" });
          return prev;
        }
        return prev.filter((s) => s !== scopeId);
      }
      return [...prev, scopeId];
    });
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      const expiresInDays =
        newKeyExpiryDays === "never" ? null : Number(newKeyExpiryDays);
      const keyData = await api.createProjectKey(selectedProject.id, {
        name: newKeyName,
        scopes: newKeyScopes,
        expires_in_days: expiresInDays,
      });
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

  const handleConfirmRevokeKey = async () => {
    if (!selectedProject || !keyPendingRevoke) return;
    setRevokingKey(true);
    try {
      await api.revokeProjectKey(selectedProject.id, keyPendingRevoke.id);
      setKeyPendingRevoke(null);
      await loadKeys(selectedProject.id);
      toast({ title: "API key revoked", tone: "info" });
    } catch (err: unknown) {
      toast({
        title: "Failed to revoke API key",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setRevokingKey(false);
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

  const handleVerifyAuditChain = async () => {
    setVerifyingChain(true);
    try {
      const res = await api.verifyAuditChain();
      setAuditVerification(res);
      toast({
        title: res.is_valid
          ? `Cryptographic chain verified (${res.total_records} records)`
          : "Audit chain tamper detected",
        description: res.message,
        tone: res.is_valid ? "success" : "error",
      });
    } catch (err: unknown) {
      toast({
        title: "Verification check failed",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setVerifyingChain(false);
    }
  };

  const handleDownloadGovernanceDossier = async () => {
    setDownloadingPackage(true);
    try {
      const dossier = await api.getGovernancePackage();
      const blob = new Blob([JSON.stringify(dossier, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `veritas_governance_${selectedProject?.slug || "project"}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast({ title: "Governance evidence dossier downloaded", tone: "success" });
    } catch (err: unknown) {
      toast({
        title: "Failed to download governance package",
        description: getErrorMessage(err),
        tone: "error",
      });
    } finally {
      setDownloadingPackage(false);
    }
  };

  const visibleKeys = useMemo(
    () => (keyFilter === "active" ? apiKeys.filter((k) => k.is_active) : apiKeys),
    [apiKeys, keyFilter]
  );

  const effectiveKey = mintedRawKey || "vai_live_your_api_key";
  const featureSlug = selectedProject?.slug || "my-app";

  const quickstartSnippet =
    sdkLang === "python"
      ? `from veritas import Veritas

client = Veritas(
    api_key="${effectiveKey}",
    base_url="${SDK_BASE_URL}"
)

with client.trace(name="${featureSlug}") as span:
    span.log_input({"prompt": "Summarize quarterly report"})
    span.log_output("Quarterly revenue rose 14% YoY.")
    span.log_tokens(input_tokens=28, output_tokens=12)`
      : sdkLang === "typescript"
      ? `import { Veritas } from "@veritas-ai/sdk";

const client = new Veritas({
  apiKey: "${effectiveKey}",
  baseUrl: "${SDK_BASE_URL}"
});

await client.trace("${featureSlug}", async (span) => {
  span.logInput({ prompt: "Summarize quarterly report" });
  span.logOutput("Quarterly revenue rose 14% YoY.");
  span.logTokens(28, 12);
});`
      : `curl -X POST "${SDK_BASE_URL}/traces/ingest" \\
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
        subtitle="Manage isolated projects, scoped ingestion credentials, SDK wiring, and cryptographic audit trails"
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto">
        <div className="panel-elevated grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line min-h-[580px]">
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
                className="btn-primary text-[11px] px-2.5 py-1"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>New</span>
              </button>
            </div>

            <div className="divide-y divide-line max-h-[600px] overflow-y-auto">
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
                          <span className="w-1.5 h-1.5 rounded-[1px] bg-accent shrink-0" aria-hidden="true" />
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

          {/* Right 8 cols: Project Keys + SDK OR Cryptographic Audit Ledger */}
          <div className="lg:col-span-8 flex flex-col">
            {selectedProject ? (
              <>
                {/* Top Sub-Navigation inside Selected Project */}
                <div className="px-5 py-2.5 border-b border-line bg-surface flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Project configuration tabs"
                    className="inline-flex items-center border border-line-control bg-canvas rounded-[4px] p-0.5 text-xs"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={panelTab === "keys"}
                      onClick={() => setPanelTab("keys")}
                      className={`px-3 py-1 rounded-[3px] transition-colors ${
                        panelTab === "keys"
                          ? "bg-primary-bg text-primary-fg font-medium"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      API Keys &amp; SDK
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={panelTab === "governance"}
                      onClick={() => setPanelTab("governance")}
                      className={`px-3 py-1 rounded-[3px] transition-colors ${
                        panelTab === "governance"
                          ? "bg-primary-bg text-primary-fg font-medium"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      Audit &amp; Governance
                    </button>
                  </div>

                  <span className="font-mono text-[11px] text-ink-muted">
                    {selectedProject.slug}
                  </span>
                </div>

                {panelTab === "keys" ? (
                  <div className="divide-y divide-line">
                    <div className="p-5 sm:p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <h2 className="text-sm font-semibold text-ink">
                            {selectedProject.name} · API Keys
                          </h2>
                          <p className="text-xs text-ink-secondary mt-0.5">
                            Scoped ingestion and CI gatekeeper credentials bound cleanly to this project.
                          </p>
                        </div>
                        <div className="flex items-center flex-wrap gap-2">
                          <div
                            role="group"
                            aria-label="Filter API keys"
                            className="inline-flex items-center bg-canvas border border-line-control rounded-[4px] p-0.5 text-[11px]"
                          >
                            <button
                              type="button"
                              aria-pressed={keyFilter === "active"}
                              onClick={() => setKeyFilter("active")}
                              className={`px-2 py-1 rounded-[3px] ${
                                keyFilter === "active"
                                  ? "bg-primary-bg text-primary-fg font-medium"
                                  : "text-ink-secondary hover:text-ink"
                              }`}
                            >
                              Active ({apiKeys.filter((k) => k.is_active).length})
                            </button>
                            <button
                              type="button"
                              aria-pressed={keyFilter === "all"}
                              onClick={() => setKeyFilter("all")}
                              className={`px-2 py-1 rounded-[3px] ${
                                keyFilter === "all"
                                  ? "bg-primary-bg text-primary-fg font-medium"
                                  : "text-ink-secondary hover:text-ink"
                              }`}
                            >
                              All ({apiKeys.length})
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={handleSendTestPing}
                            disabled={testingPing}
                            className="btn-secondary text-xs px-3 py-1.5 disabled:opacity-50"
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
                              setNewKeyScopes(["traces:write", "traces:read"]);
                              setNewKeyExpiryDays("90");
                              setShowCreateKey(true);
                            }}
                            className="btn-primary text-xs px-3 py-1.5"
                          >
                            <Key className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Create Key</span>
                          </button>
                        </div>
                      </div>

                      {keysError && (
                        <div
                          role="alert"
                          className="p-3 rounded-[3px] border border-carmine/40 bg-carmine/10 text-xs text-carmine flex items-center justify-between gap-3"
                        >
                          <span>{keysError}</span>
                          <button
                            type="button"
                            onClick={() => void loadKeys(selectedProject.id)}
                            className="btn-secondary px-2.5 py-1 text-[11px]"
                          >
                            Retry
                          </button>
                        </div>
                      )}

                      <div className="border border-line rounded-[3px] overflow-x-auto">
                        <table className="w-full text-left text-[11px] sm:text-xs">
                          <thead className="bg-subtle text-ink-secondary border-b border-line font-mono text-[10px] uppercase tracking-[0.06em]">
                            <tr>
                              <th className="py-2 px-2.5 sm:px-3.5 font-medium">Key Name</th>
                              <th className="hidden sm:table-cell py-2 px-3.5 font-medium">Prefix</th>
                              <th className="hidden md:table-cell py-2 px-3.5 font-medium">Scopes</th>
                              <th className="py-2 px-2.5 sm:px-3.5 font-medium">Status</th>
                              <th className="hidden sm:table-cell py-2 px-3.5 font-medium">Last Used</th>
                              <th className="py-2 px-2.5 sm:px-3.5 font-medium text-right">Revoke</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line font-mono text-[11px] sm:text-xs">
                            {visibleKeys.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="py-6 text-center text-ink-muted font-sans">
                                  {apiKeys.length === 0
                                    ? "No API keys created for this project yet."
                                    : "No active API keys match the selected filter."}
                                </td>
                              </tr>
                            ) : (
                              visibleKeys.map((k) => (
                                <tr key={k.id} className="hover:bg-subtle/35">
                                  <td className="py-2.5 px-2.5 sm:px-3.5 font-sans font-medium text-ink max-w-[140px] sm:max-w-none truncate">
                                    {k.name}
                                  </td>
                                  <td className="hidden sm:table-cell py-2.5 px-3.5 text-ink-secondary whitespace-nowrap">
                                    {k.key_prefix}...
                                  </td>
                                  <td className="hidden md:table-cell py-2.5 px-3.5">
                                    <div className="flex flex-wrap gap-1">
                                      {(k.scopes && k.scopes.length > 0
                                        ? k.scopes
                                        : ["traces:read", "traces:write"]
                                      ).map((sc) => (
                                        <span
                                          key={sc}
                                          className="px-1.5 py-0.5 text-[10px] bg-subtle border border-line rounded-[2px] text-ink-secondary"
                                        >
                                          {sc}
                                        </span>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-2 sm:px-3.5 whitespace-nowrap">
                                    <StatusBadge tone={k.is_active ? "viridian" : "carmine"}>
                                      {k.is_active ? "ACTIVE" : "REVOKED"}
                                    </StatusBadge>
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
                                        onClick={() => setKeyPendingRevoke(k)}
                                        className="text-carmine hover:opacity-80 p-1 rounded hover:bg-subtle transition-colors"
                                        title="Revoke Key"
                                        aria-label={`Revoke API key ${k.name}`}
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
                            Endpoint: <span className="font-mono">{SDK_BASE_URL}</span>
                          </p>
                        </div>

                        <div className="flex items-center flex-wrap gap-2">
                          <div
                            role="group"
                            aria-label="SDK language"
                            className="inline-flex items-center bg-canvas border border-line-control rounded-[4px] p-0.5 text-[11px]"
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
                            className="btn-secondary text-[11px] px-2.5 py-1"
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

                      <pre className="bg-code border border-line rounded-[3px] p-4 text-xs font-mono text-ink overflow-x-auto leading-relaxed">
                        {quickstartSnippet}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 sm:p-6 space-y-5 flex-1">
                    {/* Hash-Chain Verification & Evidence Dossier Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
                      <div>
                        <h2 className="text-sm font-semibold text-ink">
                          Immutable Cryptographic Audit Ledger
                        </h2>
                        <p className="text-xs text-ink-secondary mt-0.5">
                          SHA-256 hash-chained log of prompt publications, API key mutations, and CI gate decisions.
                        </p>
                      </div>
                      <div className="flex items-center flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleVerifyAuditChain()}
                          disabled={verifyingChain}
                          className="btn-secondary text-xs px-3 py-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
                          <span>{verifyingChain ? "Verifying..." : "Verify Chain"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadGovernanceDossier()}
                          disabled={downloadingPackage}
                          className="btn-primary text-xs px-3 py-1.5"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{downloadingPackage ? "Generating..." : "Download Dossier"}</span>
                        </button>
                      </div>
                    </div>

                    {auditVerification && (
                      <div
                        className={`p-3.5 rounded-[3px] border text-xs flex flex-wrap items-center justify-between gap-3 ${
                          auditVerification.is_valid
                            ? "border-viridian/30 bg-viridian/10 text-ink"
                            : "border-carmine/40 bg-carmine/10 text-carmine"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {auditVerification.is_valid ? (
                            <CheckCircle2 className="w-4 h-4 text-viridian shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{auditVerification.message}</span>
                        </div>
                        <div className="font-mono text-[11px] text-ink-secondary tabular-nums">
                          {auditVerification.total_records} records
                          {auditVerification.head_hash
                            ? ` · head ${auditVerification.head_hash.slice(0, 12)}`
                            : ""}
                        </div>
                      </div>
                    )}

                    <div className="border border-line rounded-[3px] overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-subtle text-ink-secondary border-b border-line font-mono text-[10px] uppercase tracking-[0.06em]">
                          <tr>
                            <th className="py-2 px-3 font-medium">Seq</th>
                            <th className="py-2 px-3 font-medium">Event</th>
                            <th className="py-2 px-3 font-medium">Actor</th>
                            <th className="hidden md:table-cell py-2 px-3 font-medium">Record Hash</th>
                            <th className="py-2 px-3 font-medium text-right">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line font-mono text-[11px] tabular-nums">
                          {loadingAudit ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-ink-muted font-sans">
                                Loading audit events...
                              </td>
                            </tr>
                          ) : auditEvents.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-ink-muted font-sans">
                                No audited project mutations recorded yet.
                              </td>
                            </tr>
                          ) : (
                            auditEvents.map((ev) => (
                              <tr key={ev.id} className="hover:bg-subtle/35">
                                <td className="py-2.5 px-3 text-ink-muted">#{ev.sequence_number}</td>
                                <td className="py-2.5 px-3">
                                  <StatusBadge tone="accent">{ev.event_type}</StatusBadge>
                                </td>
                                <td className="py-2.5 px-3 font-sans text-ink-secondary">
                                  {ev.actor_email}
                                </td>
                                <td className="hidden md:table-cell py-2.5 px-3 text-ink-muted">
                                  {ev.record_hash.slice(0, 14)}…
                                </td>
                                <td className="py-2.5 px-3 text-right text-ink-muted">
                                  {new Date(ev.created_at).toLocaleString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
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
          onClose={() => {
            setShowCreateKey(false);
            setMintedRawKey(null);
          }}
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

              <div>
                <span className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Authorized Scopes
                </span>
                <div className="border border-line rounded-[3px] divide-y divide-line bg-canvas text-xs">
                  {ALL_KEY_SCOPES.map((sc) => {
                    const checked = newKeyScopes.includes(sc.id);
                    const id = `scope-${sc.id}`;
                    return (
                      <label
                        key={sc.id}
                        htmlFor={id}
                        className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-subtle/40"
                      >
                        <div>
                          <span className="font-mono text-ink block">{sc.label}</span>
                          <span className="text-[11px] text-ink-muted">{sc.desc}</span>
                        </div>
                        <input
                          id={id}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleKeyScope(sc.id)}
                          className="border-line-control"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor={keyExpId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Expiration Window
                </label>
                <select
                  id={keyExpId}
                  value={newKeyExpiryDays}
                  onChange={(e) => setNewKeyExpiryDays(e.target.value)}
                  className="input-field w-full px-3 py-2 text-xs"
                >
                  <option value="30">30 days</option>
                  <option value="90">90 days (Recommended)</option>
                  <option value="365">365 days</option>
                  <option value="never">No automatic expiry</option>
                </select>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateKey(false);
                    setMintedRawKey(null);
                  }}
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
              <div className="p-3 bg-viridian/10 border border-viridian/30 rounded-[3px] text-xs text-viridian flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Key created. Copy it now—it will not be displayed in full again.</span>
              </div>
              <div className="p-3 bg-code border border-line rounded-[3px] font-mono text-xs text-ink break-all select-all flex items-center justify-between">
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
                onClick={() => {
                  setShowCreateKey(false);
                  setMintedRawKey(null);
                }}
                className="btn-primary w-full py-2 text-xs"
              >
                Done
              </button>
            </div>
          )}
        </Modal>

        {/* Modal: Confirm Revoke API Key */}
        <Modal
          open={Boolean(keyPendingRevoke)}
          onClose={() => !revokingKey && setKeyPendingRevoke(null)}
          title="Revoke API Key?"
          size="sm"
        >
          {keyPendingRevoke && (
            <div className="space-y-4">
              <p className="text-xs text-ink-secondary leading-relaxed">
                Are you sure you want to permanently revoke{" "}
                <strong className="text-ink">{keyPendingRevoke.name}</strong> (
                <span className="font-mono">{keyPendingRevoke.key_prefix}...</span>)?
                Any SDK clients using this credential will immediately receive{" "}
                <span className="font-mono">401 Unauthorized</span>.
              </p>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  disabled={revokingKey}
                  onClick={() => setKeyPendingRevoke(null)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={revokingKey}
                  onClick={handleConfirmRevokeKey}
                  className="btn-danger px-3.5 py-1.5 text-xs disabled:opacity-50"
                >
                  {revokingKey ? "Revoking..." : "Revoke Key"}
                </button>
              </div>
            </div>
          )}
        </Modal>
      </main>
    </>
  );
}
