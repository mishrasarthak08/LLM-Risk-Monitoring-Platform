"use client";

import React, { useState } from "react";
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
import { API_BASE_URL, api } from "@/lib/api";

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
  const [verifiedTrace, setVerifiedTrace] = useState<any | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setApiKey(keyData.raw_key);
      setStep(2);
    } catch (err: any) {
      setError(err.message || "Failed to initialize project.");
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
    } catch (err: any) {
      setError(err.message || "Failed to verify connection.");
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

      <main className="p-6 lg:p-8 max-w-3xl w-full mx-auto space-y-6 animate-enter">
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <div className="grid grid-cols-4 gap-2 flex-1 mr-4">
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
                  className={`px-3 py-2 rounded-lg border text-center font-medium transition-all duration-200 ${
                    isCurrent
                      ? "bg-primary-bg text-primary-fg border-transparent shadow-sm"
                      : isDone
                      ? "bg-sage/10 border-sage/30 text-sage"
                      : "bg-canvas border-line text-ink-muted"
                  }`}
                >
                  {label}
                </div>
              );
            })}
          </div>
          <Link href="/dashboard" className="hover:text-ink whitespace-nowrap transition-colors">
            Skip &rarr;
          </Link>
        </div>

        <div className="surface-card overflow-hidden animate-enter-1">
          <div className="h-1 w-full bg-subtle">
            <div
              className="h-full bg-accent transition-all duration-300 ease-out"
              style={{ width: `${step * 25}%` }}
            />
          </div>
          <div className="p-6 lg:p-8 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-berry/10 border border-berry/25 flex items-center space-x-2 text-xs text-berry">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleCreateProject} className="space-y-5 animate-panel">
              <div>
                <h2 className="text-base font-semibold text-ink flex items-center space-x-2">
                  <FolderPlus className="w-4 h-4 text-accent" />
                  <span>Name your project</span>
                </h2>
                <p className="text-xs text-ink-secondary mt-1">
                  Projects separate traces, prompts, and evaluations for each application.
                </p>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Project Name
                  </label>
                  <input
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
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Identifier (Slug)
                  </label>
                  <input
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
                <span>Create Project & Generate Key</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-5 animate-panel">
              <div>
                <h2 className="text-base font-semibold text-ink flex items-center space-x-2">
                  <Key className="w-4 h-4 text-ochre" />
                  <span>Your API Key</span>
                </h2>
                <p className="text-xs text-ink-secondary mt-1">
                  Store this key in your environment variables. It is shown only once.
                </p>
              </div>

              <div className="p-3.5 bg-code border border-line rounded-lg flex items-center justify-between">
                <span className="font-mono text-xs text-ink break-all select-all">
                  {apiKey}
                </span>
                <button
                  onClick={() => {
                    if (apiKey) navigator.clipboard.writeText(apiKey);
                    setCopiedKey(true);
                    toast({ title: "API key copied", tone: "success" });
                    setTimeout(() => setCopiedKey(false), 1800);
                  }}
                  className="ml-3 btn-secondary p-1.5 shrink-0"
                >
                  {copiedKey ? (
                    <Check className="w-3.5 h-3.5 text-sage" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <button
                onClick={() => setStep(3)}
                className="btn-primary text-xs px-4 py-2 inline-flex items-center space-x-1.5"
              >
                <span>Continue to SDK Setup</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-ink flex items-center space-x-2">
                    <Code2 className="w-4 h-4 text-ink-muted" />
                    <span>Connect Your Code</span>
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">
                    Add the SDK or send a test event directly to verify ingestion.
                  </p>
                </div>

                <div className="flex items-center space-x-1 bg-canvas border border-line rounded-md p-0.5 text-xs">
                  {(["python", "typescript", "curl"] as const).map((lang) => (
                    <button
                      key={lang}
                      onClick={() => setSelectedSdk(lang)}
                      className={`px-2.5 py-1 rounded capitalize font-medium ${
                        selectedSdk === lang
                          ? "bg-subtle text-ink"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {lang === "curl" ? "cURL" : lang}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <pre className="bg-code border border-line rounded-lg p-4 font-mono text-xs text-ink-secondary overflow-x-auto leading-relaxed">
                  {activeSnippet}
                </pre>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(activeSnippet);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="btn-secondary absolute right-3 top-3 px-2 py-1 text-[11px] inline-flex items-center space-x-1"
                >
                  {copiedCode ? (
                    <Check className="w-3 h-3 text-accent" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedCode ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-ink-muted">
                  Send a test event to confirm backend connectivity.
                </span>
                <button
                  onClick={handleSendTestPing}
                  disabled={verifying}
                  className="btn-primary text-xs px-4 py-2 inline-flex items-center space-x-1.5 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${verifying ? "animate-spin" : ""}`} />
                  <span>{verifying ? "Sending..." : "Send Test Ping"}</span>
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5 text-center py-4 animate-panel">
              <div className="w-12 h-12 rounded-2xl bg-sage/15 border border-sage/30 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-sage" />
              </div>
              <div>
                <h2 className="text-xl font-serif tracking-tight text-ink">
                  First trace <span className="italic text-sage">received</span>
                </h2>
                <p className="text-xs text-ink-secondary mt-1">
                  <strong>{projectName}</strong> is connected and logging telemetry.
                </p>
              </div>

              {verifiedTrace && (
                <div className="bg-code border border-line rounded-lg p-4 max-w-md mx-auto text-left font-mono text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Trace ID</span>
                    <span className="text-ink">{verifiedTrace.id.slice(0, 14)}...</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Status</span>
                    <span className="text-sage">{verifiedTrace.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Latency</span>
                    <span className="text-ink">{verifiedTrace.latency_ms} ms</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-center space-x-3 pt-2">
                <Link
                  href="/traces"
                  className="btn-primary text-xs px-4 py-2 inline-flex items-center space-x-1.5"
                >
                  <span>Inspect in Traces</span>
                  <ArrowRight className="w-3.5 h-3.5" />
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
