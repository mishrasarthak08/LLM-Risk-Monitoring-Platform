"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  FolderPlus,
  Key,
  RefreshCw,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { API_BASE_URL, api, getErrorMessage, TraceRecord } from "@/lib/api";

export default function OnboardingPage() {
  const { refreshProjects, setActiveProject } = useProject();
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [projectName, setProjectName] = useState("AI Support Copilot");
  const [projectSlug, setProjectSlug] = useState("ai-support-copilot");
  const [projectId, setProjectId] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [selectedSdk, setSelectedSdk] = useState<"python" | "typescript" | "curl">("python");
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [verifiedTrace, setVerifiedTrace] = useState<TraceRecord | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const projNameId = useId();
  const projSlugId = useId();

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const proj = await api.createProject({
        name: projectName,
        slug:
          projectSlug ||
          projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        description: "Application monitored by Veritas",
      });
      setProjectId(proj.id);
      setActiveProject(proj);
      await refreshProjects();

      const keyData = await api.createProjectKey(proj.id, "Primary Key");
      setApiKey(keyData.raw_key ?? null);
      setStep(2);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to initialize project."));
    }
  };

  const handleSendTestPing = async () => {
    if (!projectId) return;
    setVerifying(true);
    setError(null);
    try {
      const trace = await api.sendTestEvent(projectId);
      setVerifiedTrace(trace);
      setStep(4);
      toast({ title: "First trace verified", tone: "success" });
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to verify connection."));
    } finally {
      setVerifying(false);
    }
  };

  const pythonSnippet = `from veritas import Veritas

client = Veritas(
    api_key="${apiKey || "vai_live_your_api_key_here"}",
    base_url="${API_BASE_URL}"
)

with client.trace(name="${projectSlug || "my-feature"}") as span:
    span.log_input({"question": "What is our refund window?"})
    response = "Accounts include a 30-day refund window."
    span.log_output(response)
    span.log_tokens(input_tokens=45, output_tokens=18)`;

  const tsSnippet = `import { Veritas } from "@veritas-ai/sdk";

const client = new Veritas({
  apiKey: "${apiKey || "vai_live_your_api_key_here"}",
  baseUrl: "${API_BASE_URL}"
});

await client.trace("${projectSlug || "my-feature"}", async (span) => {
  span.logInput({ question: "What is our refund window?" });
  const response = "Accounts include a 30-day refund window.";
  span.logOutput(response);
  span.logTokens(45, 18);
});`;

  const curlSnippet = `curl -X POST "${API_BASE_URL}/traces/ingest" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${apiKey || "vai_live_your_api_key_here"}" \\
  -d '{
    "feature_name": "${projectSlug || "my-feature"}",
    "input_payload": {"query": "Test trace handshake"},
    "output_text": "Connection confirmed.",
    "input_tokens": 10,
    "output_tokens": 5,
    "latency_ms": 120,
    "status": "SUCCESS"
  }'`;

  const activeSnippet =
    selectedSdk === "python"
      ? pythonSnippet
      : selectedSdk === "typescript"
      ? tsSnippet
      : curlSnippet;

  return (
    <>
      <Header
        title="SDK Quickstart"
        subtitle="Create a project, generate an API key, and capture your first trace"
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-3xl w-full mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="border border-line bg-surface grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line flex-1">
            {[
              "1. Project",
              "2. API Key",
              "3. SDK Snippet",
              "4. Verify",
            ].map((label, idx) => {
              const stepNum = idx + 1;
              const isCurrent = step === stepNum;
              const isDone = step > stepNum;
              return (
                <div
                  key={label}
                  className={`px-3 py-2 text-center font-medium border-b-2 transition-colors ${
                    isCurrent
                      ? "bg-subtle border-accent text-ink"
                      : isDone
                      ? "bg-viridian/10 border-viridian text-viridian"
                      : "bg-surface border-transparent text-ink-muted"
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>
          <Link
            href="/dashboard"
            className="text-ink-secondary hover:text-ink whitespace-nowrap self-end sm:self-center"
          >
            Skip &rarr;
          </Link>
        </div>

        <div className="border border-line bg-surface overflow-hidden">
          <div className="h-[2px] w-full bg-subtle">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${step * 25}%` }}
            />
          </div>
          <div className="p-6 lg:p-8 space-y-6">
            {error && (
              <div
                role="alert"
                className="p-3 bg-carmine/10 border border-carmine/30 flex items-center space-x-2 text-xs text-carmine"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {step === 1 && (
              <form onSubmit={handleCreateProject} className="space-y-5 animate-panel">
                <div>
                  <h2 className="text-base font-semibold text-ink flex items-center space-x-2">
                    <FolderPlus className="w-4 h-4 text-accent" aria-hidden="true" />
                    <span>Name your project</span>
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">
                    Projects separate traces, prompts, and evaluations for each application.
                  </p>
                </div>

                <div className="space-y-3.5">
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
                      value={projectName}
                      onChange={(e) => {
                        setProjectName(e.target.value);
                        setProjectSlug(
                          e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-")
                        );
                      }}
                      className="input-field w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={projSlugId}
                      className="block text-xs font-medium text-ink-secondary mb-1"
                    >
                      Identifier (Slug)
                    </label>
                    <input
                      id={projSlugId}
                      type="text"
                      required
                      value={projectSlug}
                      onChange={(e) => setProjectSlug(e.target.value)}
                      className="input-field w-full px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn-primary text-xs px-4 py-2 inline-flex items-center space-x-1.5"
                >
                  <span>Create Project &amp; Generate Key</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </form>
            )}

            {step === 2 && (
              <div className="space-y-5 animate-panel">
                <div>
                  <h2 className="text-base font-semibold text-ink flex items-center space-x-2">
                    <Key className="w-4 h-4 text-ochre" aria-hidden="true" />
                    <span>Your API Key</span>
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">
                    Store this key in your environment variables. It is shown only once.
                  </p>
                </div>

                <div className="p-3.5 bg-code border border-line flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-ink break-all select-all">
                    {apiKey}
                  </span>
                  <button
                    type="button"
                    aria-label="Copy API key"
                    onClick={() => {
                      if (apiKey) navigator.clipboard.writeText(apiKey);
                      setCopiedKey(true);
                      toast({ title: "API key copied", tone: "success" });
                      setTimeout(() => setCopiedKey(false), 1800);
                    }}
                    className="btn-secondary p-1.5 shrink-0"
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
                  onClick={() => setStep(3)}
                  className="btn-primary text-xs px-4 py-2 inline-flex items-center space-x-1.5"
                >
                  <span>Continue to SDK Setup</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5 animate-panel">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-ink flex items-center space-x-2">
                      <Code2 className="w-4 h-4 text-mineral" aria-hidden="true" />
                      <span>Connect Your Code</span>
                    </h2>
                    <p className="text-xs text-ink-secondary mt-1">
                      Add the SDK or send a test event directly to verify ingestion.
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label="SDK language"
                    className="inline-flex items-center space-x-0.5 bg-canvas border border-line-control rounded p-0.5 text-xs"
                  >
                    {(["python", "typescript", "curl"] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        aria-pressed={selectedSdk === lang}
                        onClick={() => setSelectedSdk(lang)}
                        className={`px-2.5 py-1 rounded-[3px] capitalize font-medium ${
                          selectedSdk === lang
                            ? "bg-primary-bg text-primary-fg"
                            : "text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {lang === "curl" ? "cURL" : lang}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <pre className="bg-code border border-line p-4 font-mono text-xs text-ink overflow-x-auto leading-relaxed">
                    {activeSnippet}
                  </pre>
                  <button
                    type="button"
                    aria-label="Copy SDK snippet"
                    onClick={() => {
                      navigator.clipboard.writeText(activeSnippet);
                      setCopiedCode(true);
                      toast({ title: "SDK snippet copied", tone: "success" });
                      setTimeout(() => setCopiedCode(false), 1800);
                    }}
                    className="btn-secondary absolute right-3 top-3 px-2 py-1 text-[11px] inline-flex items-center space-x-1"
                  >
                    {copiedCode ? (
                      <Check className="w-3 h-3 text-viridian" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{copiedCode ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-ink-secondary">
                    Send a test event to confirm backend connectivity.
                  </span>
                  <button
                    type="button"
                    onClick={handleSendTestPing}
                    disabled={verifying}
                    className="btn-primary text-xs px-4 py-2 inline-flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${verifying ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>{verifying ? "Sending..." : "Send Test Ping"}</span>
                  </button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5 text-center py-4 animate-panel">
                <div className="w-11 h-11 border border-viridian/40 bg-viridian/10 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-5 h-5 text-viridian" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-2xl font-serif font-normal tracking-tight text-ink">
                    First trace received
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">
                    <strong>{projectName}</strong> is connected and logging telemetry.
                  </p>
                </div>

                {verifiedTrace && (
                  <div className="bg-code border border-line p-4 max-w-md mx-auto text-left font-mono text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Trace ID</span>
                      <span className="text-ink">{verifiedTrace.id.slice(0, 14)}...</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Status</span>
                      <span className="text-viridian">{verifiedTrace.status}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Latency</span>
                      <span className="text-ink tabular-nums">{verifiedTrace.latency_ms} ms</span>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href="/traces"
                    className="btn-primary text-xs px-4 py-2 inline-flex items-center space-x-1.5"
                  >
                    <span>Inspect in Traces</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <Link href="/dashboard" className="btn-secondary text-xs px-4 py-2">
                    Go to Overview
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
