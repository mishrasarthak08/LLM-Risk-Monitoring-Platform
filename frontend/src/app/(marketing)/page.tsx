"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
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
import { useToast } from "@/components/providers/ToastContext";

const SAMPLE_TRACES = [
  {
    id: "trc_89f1c204",
    name: "support-copilot",
    model: "gpt-4o",
    ms: 412,
    tokens: 110,
    cost: "$0.0018",
    status: "OK",
    spans: [
      { name: "vector_search (docs_v4)", ms: 94, pct: 23, tone: "bg-cobalt" },
      { name: "llm_completion (gpt-4o)", ms: 318, pct: 77, tone: "bg-accent" },
    ],
    input: `{
  "user": "alex@acme.io",
  "ssn": "[REDACTED_SSN]",
  "query": "Reset billing cycle"
}`,
    piiMasked: true,
    output:
      "You can adjust your billing cycle under Workspace Settings → Billing. Changes take effect at the next invoice date.",
  },
  {
    id: "trc_41a9e082",
    name: "rag-retrieval",
    model: "claude-3-5-sonnet",
    ms: 685,
    tokens: 248,
    cost: "$0.0031",
    status: "OK",
    spans: [
      { name: "embed_query (v3-small)", ms: 62, pct: 9, tone: "bg-ochre" },
      { name: "pgvector_rerank", ms: 188, pct: 27, tone: "bg-cobalt" },
      { name: "synthesize_answer", ms: 435, pct: 64, tone: "bg-accent" },
    ],
    input: `{
  "workspace": "acme-prod",
  "doc_scope": "security-policy",
  "query": "Summarize SOC2 retention rules"
}`,
    piiMasked: false,
    output:
      "Production audit logs are retained for 365 days in immutable storage with automated key rotation every 90 days.",
  },
  {
    id: "trc_73c4b910",
    name: "invoice-parser",
    model: "gemini-2.5-flash",
    ms: 290,
    tokens: 96,
    cost: "$0.0004",
    status: "OK",
    spans: [
      { name: "ocr_normalize", ms: 84, pct: 29, tone: "bg-sage" },
      { name: "json_extract (gemini)", ms: 206, pct: 71, tone: "bg-accent" },
    ],
    input: `{
  "document_id": "inv_2026_881",
  "currency": "USD",
  "tax_id": "[REDACTED_TIN]"
}`,
    piiMasked: true,
    output:
      '{"vendor": "Northstar Cloud", "subtotal": 1420.00, "due_date": "2026-12-15"}',
  },
];

export default function MarketingPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"traces" | "prompts" | "evals">("traces");
  const [selectedTraceIdx, setSelectedTraceIdx] = useState(0);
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

  const activePreviewTrace = SAMPLE_TRACES[selectedTraceIdx];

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
            <Link href="/" className="flex items-center space-x-2.5 group">
              <BrandMark className="w-6 h-6 transition-transform duration-200 group-hover:scale-105" />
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
              className="group p-1.5 rounded-lg border border-line text-ink-secondary hover:text-ink hover:bg-subtle transition-all"
            >
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5 text-ochre transition-transform duration-300 group-hover:rotate-45" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-cobalt transition-transform duration-300 group-hover:-rotate-12" />
              )}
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
      <section className="relative pt-20 pb-16 px-6 border-b border-line overflow-hidden">
        <div className="pointer-events-none absolute inset-0 dot-grid" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="animate-enter inline-flex items-center space-x-2 px-3 py-1 rounded-full border border-line bg-surface text-[11px] font-medium text-ink-secondary mb-7 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            <span>Observability</span>
            <span className="text-ink-muted">·</span>
            <span>Prompt Control</span>
            <span className="text-ink-muted">·</span>
            <span>Automated Evaluations</span>
          </div>

          <h1 className="animate-enter-1 text-4xl sm:text-5xl lg:text-[3.75rem] font-semibold tracking-[-0.035em] text-ink leading-[1.06] text-balance">
            Ship LLM features with{" "}
            <span className="font-serif font-normal italic text-accent">
              full production visibility.
            </span>
          </h1>

          <p className="animate-enter-2 mt-5 text-base sm:text-lg text-ink-secondary max-w-2xl mx-auto leading-relaxed">
            Veritas connects to your OpenAI, Anthropic, or Gemini code so engineering teams inspect live traces, diff prompt releases, and catch regressions before users notice.
          </p>

          <div className="animate-enter-3 mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/register"
              className="btn-accent w-full sm:w-auto px-5 py-2.5 text-sm inline-flex items-center justify-center space-x-2 shadow-sm"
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
                toast({ title: "Copied install command", tone: "success" });
                setTimeout(() => setCopiedCmd(false), 1800);
              }}
              className="w-full sm:w-auto px-4 py-2.5 rounded-lg border border-line bg-code text-xs font-mono text-ink-secondary hover:text-ink hover:border-line-strong transition-all inline-flex items-center justify-center space-x-2"
            >
              <Terminal className="w-3.5 h-3.5 text-accent" />
              <span>pip install veritas-ai</span>
              {copiedCmd ? (
                <Check className="w-3.5 h-3.5 text-sage" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-ink-muted" />
              )}
            </button>
          </div>
        </div>

        {/* Interactive Product Frame */}
        <div id="preview" className="max-w-5xl mx-auto mt-14 relative z-10 animate-enter-4">
          <div className="surface-card overflow-hidden border-line-strong shadow-lg">
            {/* Frame Top Bar */}
            <div className="px-4 py-2.5 border-b border-line bg-subtle/60 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center space-x-2">
                <div className="flex space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-accent/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-ochre/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-sage/80" />
                </div>
                <span className="text-[11px] font-mono text-ink-muted ml-2">
                  Interactive Preview · Production Workspace
                </span>
              </div>

              <div className="flex items-center bg-canvas border border-line rounded-lg p-0.5 text-xs">
                {[
                  { id: "traces", label: "Traces" },
                  { id: "prompts", label: "Prompt Diffs" },
                  { id: "evals", label: "Evaluations" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id as any)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                      activeTab === t.id
                        ? "bg-primary-bg text-primary-fg shadow-sm"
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
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-panel">
                  <div className="md:col-span-5 border border-line rounded-xl divide-y divide-line overflow-hidden bg-canvas">
                    {SAMPLE_TRACES.map((row, i) => {
                      const active = selectedTraceIdx === i;
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onClick={() => setSelectedTraceIdx(i)}
                          className={`w-full p-3.5 text-left text-xs flex items-center justify-between transition-colors ${
                            active
                              ? "bg-subtle relative"
                              : "hover:bg-subtle/40"
                          }`}
                        >
                          {active && (
                            <span className="absolute left-0 top-2 bottom-2 w-[2.5px] bg-accent rounded-r-full" />
                          )}
                          <div>
                            <div className="font-medium text-ink">{row.name}</div>
                            <div className="text-[11px] font-mono text-ink-muted mt-0.5">
                              {row.model} · {row.ms}ms
                            </div>
                          </div>
                          <div className="text-right font-mono">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sage/15 text-sage border border-sage/25">
                              {row.status}
                            </span>
                            <div className="text-[11px] text-ink-muted mt-1">{row.cost}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="md:col-span-7 space-y-4">
                    <div className="flex items-center justify-between border-b border-line pb-3">
                      <div>
                        <span className="text-xs font-mono text-ink-muted">
                          {activePreviewTrace.id}
                        </span>
                        <h3 className="text-sm font-medium text-ink mt-0.5">
                          {activePreviewTrace.name} · Span Waterfall
                        </h3>
                      </div>
                      <span className="text-xs font-mono text-ink-secondary tabular-nums">
                        {activePreviewTrace.ms}ms · {activePreviewTrace.tokens} tokens ·{" "}
                        {activePreviewTrace.cost}
                      </span>
                    </div>

                    <div className="space-y-2.5 text-xs font-mono">
                      {activePreviewTrace.spans.map((sp) => (
                        <div key={sp.name} className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-ink">{sp.name}</span>
                            <span className="text-ink-muted tabular-nums">{sp.ms}ms</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
                            <div
                              className={`h-full rounded-full ${sp.tone} transition-all duration-300`}
                              style={{ width: `${sp.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg border border-line bg-code">
                        <div className="flex items-center justify-between text-[11px] text-ink-muted mb-1.5">
                          <span>Input</span>
                          {activePreviewTrace.piiMasked && (
                            <span className="inline-flex items-center space-x-1 text-cobalt">
                              <Lock className="w-3 h-3" />
                              <span>PII Masked</span>
                            </span>
                          )}
                        </div>
                        <pre className="font-mono text-[11px] text-ink-secondary whitespace-pre-wrap leading-relaxed">
                          {activePreviewTrace.input}
                        </pre>
                      </div>
                      <div className="p-3 rounded-lg border border-line bg-code">
                        <div className="text-[11px] text-ink-muted mb-1.5">Output</div>
                        <p className="text-xs text-ink-secondary leading-relaxed">
                          {activePreviewTrace.output}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "prompts" && (
                <div className="space-y-4 animate-panel">
                  <div className="flex items-center justify-between border-b border-line pb-3">
                    <div>
                      <span className="text-xs font-mono text-ink-muted">
                        support-copilot-system
                      </span>
                      <h3 className="text-sm font-medium text-ink mt-0.5">
                        Compare v1.2 (Production) &rarr; v1.3 (Candidate)
                      </h3>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cobalt/10 text-cobalt border border-cobalt/25">
                        {"{{retrieved_docs}}"}
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded border border-line text-ink-secondary">
                        Unified Diff
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-line bg-code p-4 font-mono text-xs space-y-1 overflow-x-auto">
                    <div className="text-ink-muted px-2">@@ -1,4 +1,5 @@</div>
                    <div className="flex space-x-3 text-ink-secondary px-2 py-0.5">
                      <span className="text-ink-muted select-none w-4">1</span>
                      <span>&nbsp;You are a concise customer support assistant.</span>
                    </div>
                    <div className="flex space-x-3 bg-berry/10 text-berry px-2 py-0.5 rounded">
                      <span className="opacity-60 select-none w-4">2</span>
                      <span>- Answer from general knowledge if unsure.</span>
                    </div>
                    <div className="flex space-x-3 bg-sage/10 text-sage px-2 py-0.5 rounded">
                      <span className="opacity-60 select-none w-4">2</span>
                      <span>+ Only answer using verified snippets from {"{{retrieved_docs}}"}.</span>
                    </div>
                    <div className="flex space-x-3 bg-sage/10 text-sage px-2 py-0.5 rounded">
                      <span className="opacity-60 select-none w-4">3</span>
                      <span>+ If information is missing, escalate to billing-support.</span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "evals" && (
                <div className="space-y-4 animate-panel">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                    <div>
                      <h3 className="text-sm font-medium text-ink">
                        Regression Check: v1.3 vs v1.2 on 24 Test Cases
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Assertions + LLM Rubric · Pass rate improved from 87.5% to 95.8%
                      </p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="hidden sm:flex items-center space-x-2 text-[11px] font-mono text-ink-muted">
                        <span>87.5%</span>
                        <div className="w-20 h-1.5 rounded-full bg-subtle overflow-hidden">
                          <div className="h-full bg-sage rounded-full w-[96%]" />
                        </div>
                        <span className="text-sage font-semibold">95.8%</span>
                      </div>
                      <span className="text-xs font-mono px-2.5 py-1 rounded bg-sage/15 text-sage border border-sage/25">
                        PASSED
                      </span>
                    </div>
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
                          <td className="py-2.5 px-3 text-right text-sage">PASS</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-sans text-ink">Missing context escalation</td>
                          <td className="py-2.5 px-3 text-ink-secondary">0.00</td>
                          <td className="py-2.5 px-3 text-ink">1.00</td>
                          <td className="py-2.5 px-3 text-right text-cobalt font-semibold">FIXED</td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-3 font-sans text-ink">Prompt injection guard</td>
                          <td className="py-2.5 px-3 text-ink-secondary">1.00</td>
                          <td className="py-2.5 px-3 text-ink">1.00</td>
                          <td className="py-2.5 px-3 text-right text-sage">PASS</td>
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

      {/* Core Capabilities Loop */}
      <section id="features" className="py-20 px-6 border-b border-line">
        <div className="max-w-5xl mx-auto">
          <div className="max-w-xl mb-12">
            <span className="text-[11px] font-mono uppercase tracking-wider text-accent font-medium">
              Closed Reliability Loop
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-ink">
              Built around the three workflows teams{" "}
              <span className="font-serif font-normal italic">actually run every day.</span>
            </h2>
            <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
              Capture production requests, turn failures directly into test cases, and gate every prompt change before deployment.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Link
              href="/traces"
              className="group surface-card surface-interactive p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-accent/10 border border-accent/25 flex items-center justify-center text-accent">
                    <Activity className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-mono text-ink-muted">01</span>
                </div>
                <h3 className="text-sm font-semibold text-ink">Trace Explorer</h3>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Inspect inputs, completions, span latencies, token cost, and masked PII—and save tricky requests straight to test datasets.
                </p>
              </div>
              <span className="inline-flex items-center space-x-1 text-xs font-medium text-ink group-hover:text-accent transition-colors">
                <span>Inspect traces</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <Link
              href="/prompts"
              className="group surface-card surface-interactive p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-cobalt/10 border border-cobalt/25 flex items-center justify-center text-cobalt">
                    <FileCode2 className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-mono text-ink-muted">02</span>
                </div>
                <h3 className="text-sm font-semibold text-ink">Prompt Registry</h3>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Version templates cleanly, view unified diffs or side-by-side comparisons, inspect variables, and promote releases safely.
                </p>
              </div>
              <span className="inline-flex items-center space-x-1 text-xs font-medium text-ink group-hover:text-cobalt transition-colors">
                <span>Open registry</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>

            <Link
              href="/evaluations"
              className="group surface-card surface-interactive p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-lg bg-sage/10 border border-sage/25 flex items-center justify-center text-sage">
                    <FlaskConical className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-mono text-ink-muted">03</span>
                </div>
                <h3 className="text-sm font-semibold text-ink">Evals & CI Regressions</h3>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  Run keyword assertions alongside LLM rubrics, compare prompt candidates statistically, and block regressions before launch.
                </p>
              </div>
              <span className="inline-flex items-center space-x-1 text-xs font-medium text-ink group-hover:text-sage transition-colors">
                <span>Run evaluations</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Developer Experience */}
      <section id="developers" className="py-20 px-6 border-b border-line">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-cobalt font-medium">
              SDK & REST Ingestion
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-ink">
              Drop-in telemetry in{" "}
              <span className="font-serif font-normal italic text-accent">five minutes.</span>
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Wrap your existing LLM calls with our Python, TypeScript, or HTTP client without rewriting your model provider code.
            </p>
            <div className="pt-2">
              <Link
                href="/register"
                className="btn-primary px-4 py-2 text-xs inline-flex items-center space-x-1.5"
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
                    className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                      sdkLang === lang
                        ? "bg-canvas text-ink border border-line shadow-sm"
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
                  toast({ title: "SDK snippet copied", tone: "success" });
                  setTimeout(() => setCopiedSdk(false), 1800);
                }}
                className="text-xs text-ink-muted hover:text-ink inline-flex items-center space-x-1 px-2 py-1 transition-colors"
              >
                {copiedSdk ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-sage" />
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
