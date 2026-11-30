"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  FileCode2,
  FlaskConical,
  Lock,
  Moon,
  Sun,
  Terminal,
} from "lucide-react";
import { BrandMark } from "@/components/ui/BrandMark";

export default function MarketingPage() {
  const [activeTab, setActiveTab] = useState<"traces" | "prompts" | "evals">("traces");
  const [sdkLang, setSdkLang] = useState<"python" | "typescript" | "curl">("python");
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = (localStorage.getItem("veritas_theme") as "dark" | "light") || "dark";
    setTheme(saved);
    document.documentElement.classList.toggle("dark", saved === "dark");
  }, []);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("veritas_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const sdkCode =
    sdkLang === "python"
      ? `from veritas import Veritas

client = Veritas(api_key="vai_live_...")

with client.trace(name="support-copilot") as span:
    span.log_input({"user_query": "How do I reset billing?"})
    reply = llm.complete("How do I reset billing?")
    span.log_output(reply)
    span.log_tokens(input_tokens=42, output_tokens=68)`
      : sdkLang === "typescript"
      ? `import { Veritas } from "@veritas-ai/sdk";

const veritas = new Veritas({ apiKey: process.env.VERITAS_API_KEY });

await veritas.trace("support-copilot", async (span) => {
  span.logInput({ userQuery: "How do I reset billing?" });
  const reply = await llm.complete("How do I reset billing?");
  span.logOutput(reply);
  span.logTokens(42, 68);
});`
      : `curl -X POST https://api.veritas.app/api/v1/traces/ingest \\
  -H "X-API-Key: vai_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{
    "feature_name": "support-copilot",
    "input_payload": {"user_query": "How do I reset billing?"},
    "output_text": "Open Billing in Workspace Settings.",
    "input_tokens": 42,
    "output_tokens": 68,
    "latency_ms": 410
  }'`;

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Navigation */}
      <header className="sticky top-0 z-50 h-14 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-6 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <Link href="/" className="flex items-center space-x-2.5">
              <BrandMark className="w-6 h-6" />
              <span className="font-semibold tracking-tight text-sm text-ink">
                Veritas
              </span>
            </Link>

            <nav className="hidden md:flex items-center space-x-6 text-xs font-medium text-ink-secondary">
              <a href="#features" className="hover:text-ink transition-colors">
                Platform
              </a>
              <a href="#preview" className="hover:text-ink transition-colors">
                Product
              </a>
              <a href="#developers" className="hover:text-ink transition-colors">
                SDKs
              </a>
              <Link href="/dashboard" className="hover:text-ink transition-colors">
                Live Demo
              </Link>
            </nav>
          </div>

          <div className="flex items-center space-x-2.5">
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-1.5 rounded-md border border-line text-ink-secondary hover:text-ink hover:bg-subtle transition-colors"
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <Link
              href="/login"
              className="text-xs font-medium text-ink-secondary hover:text-ink px-3 py-1.5 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="btn-primary text-xs px-3.5 py-1.5 inline-flex items-center space-x-1.5"
            >
              <span>Get started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative pt-20 pb-16 px-6 border-b border-line">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage: "radial-gradient(var(--text-primary) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full border border-line bg-surface text-[11px] font-medium text-ink-secondary mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span>Observability, Prompt Control & Automated Evaluations</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-[-0.035em] text-ink leading-[1.08] text-balance">
            Ship LLM features with full production visibility.
          </h1>

          <p className="mt-5 text-base sm:text-lg text-ink-secondary max-w-2xl mx-auto leading-relaxed">
            Veritas connects to your existing OpenAI, Anthropic, or Gemini code so your team can trace requests, compare prompt versions, and catch regressions before users do.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/register"
              className="btn-primary w-full sm:w-auto px-5 py-2.5 text-sm inline-flex items-center justify-center space-x-2"
            >
              <span>Start for free</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href="/dashboard"
              className="btn-secondary w-full sm:w-auto px-5 py-2.5 text-sm inline-flex items-center justify-center"
            >
              Open live demo
            </Link>

            <button
              onClick={() => {
                navigator.clipboard.writeText("pip install veritas-ai");
                setCopiedCmd(true);
                setTimeout(() => setCopiedCmd(false), 1800);
              }}
              className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-line bg-code text-xs font-mono text-ink-secondary hover:text-ink transition-colors inline-flex items-center justify-center space-x-2"
            >
              <Terminal className="w-3.5 h-3.5 text-ink-muted" />
              <span>pip install veritas-ai</span>
              {copiedCmd ? (
                <Check className="w-3.5 h-3.5 text-accent" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-ink-muted" />
              )}
            </button>
          </div>
        </div>

        {/* Interactive Product Frame */}
        <div id="preview" className="max-w-5xl mx-auto mt-14 relative z-10">
          <div className="surface-card overflow-hidden shadow-sm">
            {/* Frame Top Bar */}
            <div className="px-4 py-2.5 border-b border-line bg-subtle/60 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center space-x-2">
                <div className="flex space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                  <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                  <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                </div>
                <span className="text-[11px] font-mono text-ink-muted ml-2">
                  Interactive Preview · Production Workspace
                </span>
              </div>

              <div className="flex items-center bg-canvas border border-line rounded-md p-0.5 text-xs">
                {[
                  { id: "traces", label: "Traces" },
                  { id: "prompts", label: "Prompt Diffs" },
                  { id: "evals", label: "Evaluations" },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id as any)}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      activeTab === t.id
                        ? "bg-subtle text-ink"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Frame Body */}
            <div className="p-6">
              {activeTab === "traces" && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  <div className="md:col-span-5 border border-line rounded-lg divide-y divide-line overflow-hidden bg-canvas">
                    {[
                      { name: "support-copilot", model: "gpt-4o", ms: "412ms", cost: "$0.0018", status: "OK" },
                      { name: "rag-retrieval", model: "claude-3-5-sonnet", ms: "685ms", cost: "$0.0031", status: "OK" },
                      { name: "invoice-parser", model: "gemini-2.5-flash", ms: "290ms", cost: "$0.0004", status: "OK" },
                    ].map((row, i) => (
                      <div
                        key={row.name}
                        className={`p-3 text-xs flex items-center justify-between ${
                          i === 0 ? "bg-subtle" : ""
                        }`}
                      >
                        <div>
                          <div className="font-medium text-ink">{row.name}</div>
                          <div className="text-[11px] font-mono text-ink-muted mt-0.5">
                            {row.model} · {row.ms}
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                            {row.status}
                          </span>
                          <div className="text-[11px] text-ink-muted mt-1">{row.cost}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="md:col-span-7 space-y-4">
                    <div className="flex items-center justify-between border-b border-line pb-3">
                      <div>
                        <span className="text-xs font-mono text-ink-muted">trc_89f1c204</span>
                        <h3 className="text-sm font-medium text-ink mt-0.5">
                          support-copilot · Span Waterfall
                        </h3>
                      </div>
                      <span className="text-xs font-mono text-ink-secondary tabular-nums">
                        412ms · 110 tokens · $0.0018
                      </span>
                    </div>

                    <div className="space-y-2 text-xs font-mono">
                      <div className="flex items-center justify-between p-2 rounded bg-subtle">
                        <span className="text-ink">vector_search (docs_v4)</span>
                        <span className="text-ink-muted">94ms</span>
                      </div>
                      <div className="flex items-center justify-between p-2 rounded bg-subtle">
                        <span className="text-ink">llm_completion (gpt-4o)</span>
                        <span className="text-ink-muted">318ms</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg border border-line bg-code">
                        <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1.5">
                          <span>Input</span>
                          <span className="inline-flex items-center space-x-1 text-accent">
                            <Lock className="w-3 h-3" />
                            <span>PII Masked</span>
                          </span>
                        </div>
                        <pre className="font-mono text-[11px] text-ink-secondary whitespace-pre-wrap">
{`{
  "user": "alex@acme.io",
  "ssn": "[REDACTED_SSN]",
  "query": "Reset billing cycle"
}`}
                        </pre>
                      </div>
                      <div className="p-3 rounded-lg border border-line bg-code">
                        <div className="text-[11px] text-ink-muted mb-1.5">Output</div>
                        <p className="text-xs text-ink-secondary leading-relaxed">
                          You can adjust your billing cycle under Workspace Settings &rarr; Billing. Changes take effect at the next invoice date.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "prompts" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-line pb-3">
                    <div>
                      <span className="text-xs font-mono text-ink-muted">support-copilot-system</span>
                      <h3 className="text-sm font-medium text-ink mt-0.5">
                        Compare v1.2 (Production) &rarr; v1.3 (Draft)
                      </h3>
                    </div>
                    <span className="text-xs font-mono px-2 py-0.5 rounded border border-line text-ink-secondary">
                      Unified Diff
                    </span>
                  </div>
                  <div className="rounded-lg border border-line bg-code p-4 font-mono text-xs space-y-1 overflow-x-auto">
                    <div className="text-ink-muted">@@ -1,4 +1,5 @@</div>
                    <div className="text-ink-secondary">
                      &nbsp;You are a concise customer support assistant.
                    </div>
                    <div className="bg-rose-500/10 text-rose-400 px-2 py-0.5 rounded">
                      - Answer from general knowledge if unsure.
                    </div>
                    <div className="bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded">
                      + Only answer using verified snippets from {"{{retrieved_docs}}"}.
                    </div>
                    <div className="bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded">
                      + If information is missing, escalate to billing-support.
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "evals" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-line pb-3">
                    <div>
                      <h3 className="text-sm font-medium text-ink">
                        Regression Check: v1.3 vs v1.2 on 24 Test Cases
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Assertions + LLM Rubric · Pass rate improved from 87.5% to 95.8%
                      </p>
                    </div>
                    <span className="text-xs font-mono px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      PASSED
                    </span>
                  </div>

                  <div className="border border-line rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-subtle text-ink-muted border-b border-line">
                        <tr>
                          <th className="py-2 px-3 font-medium">Test Case</th>
                          <th className="py-2 px-3 font-medium">Baseline</th>
                          <th className="py-2 px-3 font-medium">Candidate</th>
                          <th className="py-2 px-3 font-medium text-right">Outcome</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line font-mono">
                        <tr>
                          <td className="py-2.5 px-3 font-sans text-ink">Refund policy boundary</td>
                          <td className="py-2.5 px-3 text-ink-secondary">1.00</td>
                          <td className="py-2.5 px-3 text-ink">1.00</td>
                          <td className="py-2.5 px-3 text-right text-emerald-500">PASS</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-sans text-ink">Missing context escalation</td>
                          <td className="py-2.5 px-3 text-ink-secondary">0.00</td>
                          <td className="py-2.5 px-3 text-ink">1.00</td>
                          <td className="py-2.5 px-3 text-right text-emerald-500">FIXED</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-sans text-ink">Prompt injection guard</td>
                          <td className="py-2.5 px-3 text-ink-secondary">1.00</td>
                          <td className="py-2.5 px-3 text-ink">1.00</td>
                          <td className="py-2.5 px-3 text-right text-emerald-500">PASS</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="features" className="py-20 px-6 border-b border-line">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-ink">
              Everything your AI engineering team needs, nothing it doesn&apos;t.
            </h2>
            <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
              Built around the three workflows teams actually run every day: inspecting production requests, shipping prompt changes safely, and evaluating outputs against real edge cases.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="surface-card p-6 space-y-3">
              <div className="w-8 h-8 rounded-lg bg-subtle border border-line flex items-center justify-center text-ink">
                <Activity className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-ink">Trace Explorer</h3>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Capture prompts, model completions, span latencies, token usage, and estimated cost across multi-step chains with automatic PII scrubbing.
              </p>
            </div>

            <div className="surface-card p-6 space-y-3">
              <div className="w-8 h-8 rounded-lg bg-subtle border border-line flex items-center justify-center text-ink">
                <FileCode2 className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-ink">Prompt Registry</h3>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Version every prompt edit, inspect line-by-line diffs between releases, and promote or roll back production prompts cleanly.
              </p>
            </div>

            <div className="surface-card p-6 space-y-3">
              <div className="w-8 h-8 rounded-lg bg-subtle border border-line flex items-center justify-center text-ink">
                <FlaskConical className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-semibold text-ink">Evals & CI Regressions</h3>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Maintain versioned test datasets, run deterministic assertions alongside LLM scoring, and catch prompt regressions before merging.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Developer Experience */}
      <section id="developers" className="py-20 px-6 border-b border-line">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-ink">
              Drop-in instrumentation in five minutes.
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Send traces over HTTP or with our Python and TypeScript clients without changing your LLM provider or orchestration code.
            </p>
            <div className="pt-2">
              <Link
                href="/register"
                className="btn-secondary px-4 py-2 text-xs inline-flex items-center space-x-1.5"
              >
                <span>Create API Key</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 surface-card overflow-hidden">
            <div className="px-4 py-2 border-b border-line bg-subtle/60 flex items-center justify-between">
              <div className="flex space-x-1 text-xs">
                {(["python", "typescript", "curl"] as const).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setSdkLang(lang)}
                    className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors ${
                      sdkLang === lang
                        ? "bg-canvas text-ink border border-line"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {lang === "curl" ? "cURL" : lang}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(sdkCode);
                  setCopiedSdk(true);
                  setTimeout(() => setCopiedSdk(false), 1800);
                }}
                className="text-xs text-ink-muted hover:text-ink inline-flex items-center space-x-1 px-2 py-1"
              >
                {copiedSdk ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-accent" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-ink-secondary bg-code overflow-x-auto leading-relaxed">
              {sdkCode}
            </pre>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-6 bg-canvas text-xs text-ink-muted">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <BrandMark className="w-5 h-5" />
            <span className="font-medium text-ink">Veritas</span>
            <span>·</span>
            <span>LLM Observability & Evaluation</span>
          </div>
          <div className="flex items-center space-x-6">
            <Link href="/dashboard" className="hover:text-ink transition-colors">
              Console
            </Link>
            <Link href="/traces" className="hover:text-ink transition-colors">
              Traces
            </Link>
            <Link href="/prompts" className="hover:text-ink transition-colors">
              Prompts
            </Link>
            <Link href="/evaluations" className="hover:text-ink transition-colors">
              Evaluations
            </Link>
            <Link href="/login" className="hover:text-ink transition-colors">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
