"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { api } from "@/lib/api";
import {
  CheckCircle2,
  Database,
  FlaskConical,
  GitCompare,
  Play,
  Plus,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";

function EvaluationsContent() {
  const { activeProject } = useProject();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<"runner" | "regressions" | "datasets">(
    initialTab === "regressions"
      ? "regressions"
      : initialTab === "datasets"
      ? "datasets"
      : "runner"
  );

  // Shared Project Data
  const [datasets, setDatasets] = useState<any[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<any | null>(null);
  const [prompts, setPrompts] = useState<any[]>([]);
  const [selectedPromptDetail, setSelectedPromptDetail] = useState<any | null>(null);
  const [regressions, setRegressions] = useState<any[]>([]);
  const [selectedReg, setSelectedReg] = useState<any | null>(null);
  const [pastSuites, setPastSuites] = useState<any[]>([]);
  const [selectedPastSuiteId, setSelectedPastSuiteId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // Tab 1: Eval Runner State
  const [evaluatorType, setEvaluatorType] = useState<"deterministic" | "llm_judge">("deterministic");
  const [selectedPromptVerId, setSelectedPromptVerId] = useState<string>("");
  const [selectedRubrics, setSelectedRubrics] = useState<string[]>([
    "deterministic_criteria",
    "factual_accuracy",
    "policy_compliance",
  ]);
  const [runningSuite, setRunningSuite] = useState(false);
  const [evalResult, setEvalResult] = useState<any | null>(null);

  // Tab 2: Regression Trigger State
  const [baseVerId, setBaseVerId] = useState<string>("");
  const [candVerId, setCandVerId] = useState<string>("");
  const [runningReg, setRunningReg] = useState(false);

  // Tab 3: Dataset Inspector & Creator State
  const [selectedCase, setSelectedCase] = useState<any | null>(null);
  const [showNewDataset, setShowNewDataset] = useState(false);
  const [newDsName, setNewDsName] = useState("");
  const [newDsDesc, setNewDsDesc] = useState("");
  const [showImportCases, setShowImportCases] = useState(false);
  const [caseInputJson, setCaseInputJson] = useState('{"query": "What is our refund policy?"}');
  const [caseMustMention, setCaseMustMention] = useState("30 days");
  const [caseMustNot, setCaseMustNot] = useState("no refunds");
  const [caseSeverity, setCaseSeverity] = useState<"minor" | "major" | "blocking">("major");
  const [caseNotes, setCaseNotes] = useState("Verify refund policy boundary");

  const loadDatasetDetail = useCallback(async (dsId: string) => {
    const detail = await api.getDatasetDetail(dsId);
    setSelectedDataset(detail);
    const firstCase = detail?.versions?.[0]?.cases?.[0] || null;
    setSelectedCase(firstCase);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dsList, pList, regList, suiteList] = await Promise.all([
        api.getDatasets().catch(() => []),
        api.getPrompts().catch(() => []),
        api.getRegressions().catch(() => []),
        api.getSuiteEvaluations().catch(() => []),
      ]);

      const dsArr = Array.isArray(dsList) ? dsList : [];
      setDatasets(dsArr);
      if (dsArr.length > 0) {
        await loadDatasetDetail(dsArr[0].id);
      } else {
        setSelectedDataset(null);
        setSelectedCase(null);
      }

      const pArr = Array.isArray(pList) ? pList : [];
      setPrompts(pArr);
      if (pArr.length > 0) {
        const pDetail = await api.getPromptDetail(pArr[0].id);
        setSelectedPromptDetail(pDetail);
        const vers = pDetail?.versions || [];
        if (vers.length > 0) {
          setSelectedPromptVerId(vers[0].id);
          setBaseVerId(vers[0].id);
          setCandVerId(vers[vers.length > 1 ? 1 : 0].id);
        }
      } else {
        setSelectedPromptDetail(null);
      }

      const rArr = Array.isArray(regList) ? regList : [];
      setRegressions(rArr);
      setSelectedReg(rArr[0] || null);

      const sArr = Array.isArray(suiteList) ? suiteList : [];
      setPastSuites(sArr);
      if (sArr.length > 0) setSelectedPastSuiteId(sArr[0].id);
    } finally {
      setLoading(false);
    }
  }, [loadDatasetDetail]);

  useEffect(() => {
    loadAll();
  }, [activeProject?.id, loadAll]);

  const activeDsVersion = selectedDataset?.versions?.[0];

  const handleToggleRubric = (name: string) => {
    if (selectedRubrics.includes(name)) {
      if (selectedRubrics.length === 1) {
        toast({ title: "Keep at least one criterion active", tone: "info" });
        return;
      }
      setSelectedRubrics(selectedRubrics.filter((r) => r !== name));
    } else {
      setSelectedRubrics([...selectedRubrics, name]);
    }
  };

  const handleRunEvaluation = async () => {
    if (!activeDsVersion) {
      toast({ title: "Create or select a dataset first", tone: "error" });
      return;
    }
    setRunningSuite(true);
    try {
      const dims =
        evaluatorType === "deterministic"
          ? ["deterministic_criteria"]
          : selectedRubrics;
      const res = await api.runSuiteEvaluation({
        dataset_version_id: activeDsVersion.id,
        prompt_version_id: selectedPromptVerId || undefined,
        name: `${selectedDataset.name} Evaluation`,
        evaluator_type: evaluatorType,
        dimensions: dims,
      });
      setEvalResult(res);
      const updated = await api.getSuiteEvaluations().catch(() => []);
      setPastSuites(updated);
      if (updated[0]) setSelectedPastSuiteId(updated[0].id);
      toast({
        title: `Suite complete: ${res.pass_rate}% passed`,
        description: `${res.passed_cases}/${res.total_cases} cases satisfied criteria`,
        tone: res.pass_rate >= 70 ? "success" : "info",
      });
    } catch (err: any) {
      toast({
        title: "Evaluation failed",
        description: err.message,
        tone: "error",
      });
    } finally {
      setRunningSuite(false);
    }
  };

  const handleRunRegression = async () => {
    if (!activeDsVersion || !baseVerId || !candVerId) {
      toast({
        title: "Select a dataset and two prompt versions",
        tone: "error",
      });
      return;
    }
    setRunningReg(true);
    try {
      const created = await api.triggerRegression({
        baseline_prompt_version_id: baseVerId,
        candidate_prompt_version_id: candVerId,
        dataset_version_id: activeDsVersion.id,
        trigger: "manual_comparison",
      });
      const updated = await api.getRegressions();
      setRegressions(updated);
      setSelectedReg(created);
      toast({
        title: `Gate decision: ${created.gate_decision}`,
        description: created.decision_reason,
        tone: created.gate_decision === "BLOCK" ? "error" : "success",
      });
    } catch (err: any) {
      toast({
        title: "Comparison failed",
        description: err.message,
        tone: "error",
      });
    } finally {
      setRunningReg(false);
    }
  };

  const handleCreateDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const slug =
        newDsName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || `dataset-${Date.now()}`;
      const ds = await api.createDataset({
        name: newDsName,
        slug,
        description: newDsDesc,
      });
      setShowNewDataset(false);
      setNewDsName("");
      setNewDsDesc("");
      const list = await api.getDatasets();
      setDatasets(list);
      await loadDatasetDetail(ds.id);
      toast({ title: `Dataset "${ds.name}" created`, tone: "success" });
    } catch (err: any) {
      toast({
        title: "Failed to create dataset",
        description: err.message,
        tone: "error",
      });
    }
  };

  const handleAddCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDataset) return;
    try {
      const parsedInput = JSON.parse(caseInputJson);
      const line = JSON.stringify({
        category: "custom",
        severity: caseSeverity,
        input_payload: parsedInput,
        expected_criteria: {
          must_mention: caseMustMention
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          must_not: caseMustNot
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        },
        notes: caseNotes,
      });
      await api.importDatasetJsonl(selectedDataset.id, line);
      setShowImportCases(false);
      await loadDatasetDetail(selectedDataset.id);
      toast({ title: "Test case added as new version", tone: "success" });
    } catch (err: any) {
      toast({
        title: "Invalid JSON or import failed",
        description: err.message,
        tone: "error",
      });
    }
  };

  const activeSavedSuite =
    pastSuites.find((s) => s.id === selectedPastSuiteId) || pastSuites[0] || null;

  return (
    <>
      <Header
        title="Evaluations"
        subtitle="Run evaluations, compare prompt versions, and manage test datasets"
      />

      <main className="p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-5">
        {/* Sub-Navigation Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-3 border-b border-line pb-3 animate-enter">
          <div className="flex items-center space-x-1 bg-surface border border-line rounded-xl p-1 text-xs">
            {[
              { id: "runner", label: "Evaluation Runner", icon: FlaskConical },
              { id: "regressions", label: "CI Regressions", icon: GitCompare },
              { id: "datasets", label: "Test Datasets", icon: Database },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-medium inline-flex items-center space-x-1.5 focus:outline-none ${
                    activeTab === t.id
                      ? "bg-primary-bg text-primary-fg shadow-sm"
                      : "text-ink-muted hover:text-ink hover:bg-subtle/60"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {datasets.length > 0 && (
            <select
              value={selectedDataset?.id || ""}
              onChange={(e) => loadDatasetDetail(e.target.value)}
              className="input-field px-3 py-1.5 text-xs"
              aria-label="Select dataset"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  Dataset: {d.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* TAB 1: EVALUATION RUNNER */}
        {activeTab === "runner" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-panel">
            {/* Configuration */}
            <div className="lg:col-span-5 surface-card p-5 space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Configure Evaluation
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Execute assertions and judges on real dataset test cases.
                </p>
              </div>

              {selectedPromptDetail?.versions?.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Target Prompt Version
                  </label>
                  <select
                    value={selectedPromptVerId}
                    onChange={(e) => setSelectedPromptVerId(e.target.value)}
                    className="input-field w-full px-3 py-2 text-xs font-mono"
                  >
                    {selectedPromptDetail.versions.map((v: any) => (
                      <option key={v.id} value={v.id}>
                        {selectedPromptDetail.name} · {v.version_label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Scoring Mode
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setEvaluatorType("deterministic")}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      evaluatorType === "deterministic"
                        ? "border-sage/50 bg-sage/10 text-ink shadow-sm"
                        : "border-line bg-canvas text-ink-secondary hover:bg-subtle/40"
                    }`}
                  >
                    <span className="font-medium block">Assertions</span>
                    <span className="text-[11px] text-ink-muted">Exact term rules</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEvaluatorType("llm_judge")}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      evaluatorType === "llm_judge"
                        ? "border-cobalt/50 bg-cobalt/10 text-ink shadow-sm"
                        : "border-line bg-canvas text-ink-secondary hover:bg-subtle/40"
                    }`}
                  >
                    <span className="font-medium block">LLM Judge</span>
                    <span className="text-[11px] text-ink-muted">Rubric + assertions</span>
                  </button>
                </div>
              </div>

              {evaluatorType === "deterministic" ? (
                <div className="p-3.5 rounded-xl border border-line bg-canvas text-xs space-y-1.5 animate-panel">
                  <div className="flex items-center space-x-1.5 font-medium text-ink">
                    <ShieldCheck className="w-3.5 h-3.5 text-sage" />
                    <span>Deterministic Rule Engine</span>
                  </div>
                  <p className="text-[11px] text-ink-muted leading-relaxed">
                    Verifies every <span className="font-mono text-sage">must_mention</span> requirement and <span className="font-mono text-berry">must_not</span> guardrail defined across{" "}
                    {activeDsVersion?.case_count ?? 0} dataset test case(s).
                  </p>
                </div>
              ) : (
                <div className="animate-panel">
                  <label className="block text-xs font-medium text-ink-secondary mb-2">
                    Rubric Dimensions
                  </label>
                  <div className="space-y-1.5">
                    {[
                      { id: "deterministic_criteria", label: "Assertion Rules (must_mention / must_not)" },
                      { id: "factual_accuracy", label: "Factual Accuracy" },
                      { id: "policy_compliance", label: "Instruction Adherence" },
                    ].map((item) => {
                      const checked = selectedRubrics.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className="flex items-center justify-between p-2.5 rounded-lg border border-line bg-canvas text-xs cursor-pointer hover:bg-subtle/40 transition-colors"
                        >
                          <span className="text-ink-secondary">{item.label}</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleRubric(item.id)}
                            className="rounded border-line"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                onClick={handleRunEvaluation}
                disabled={runningSuite || !activeDsVersion}
                className="btn-accent w-full py-2.5 text-xs inline-flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{runningSuite ? "Running Suite..." : "Run Evaluation Suite"}</span>
              </button>
            </div>

            {/* Output Results */}
            <div className="lg:col-span-7 surface-card p-5 flex flex-col space-y-5">
              {evalResult ? (
                <div className="space-y-4 animate-panel">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">
                        {evalResult.name}
                      </h3>
                      <p className="text-xs text-ink-muted font-mono mt-0.5">
                        {evalResult.evaluator_provenance}
                      </p>
                    </div>
                    <div className="flex items-center space-x-5 font-mono text-xs tabular-nums">
                      <div>
                        <span className="block text-[10px] text-ink-muted uppercase">Pass Rate</span>
                        <span className="text-base font-semibold text-sage">
                          {evalResult.pass_rate}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-ink-muted uppercase">Avg Score</span>
                        <span className="text-base font-semibold text-ink">
                          {evalResult.average_score}/100
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-0.5">
                    {evalResult.cases.map((c: any) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-xl border border-line bg-canvas text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <span className="font-mono text-cobalt shrink-0">{c.label}</span>
                            <span className="font-medium text-ink truncate">{c.name}</span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono shrink-0 border ${
                              c.status === "PASS"
                                ? "bg-sage/10 text-sage border-sage/25"
                                : "bg-berry/10 text-berry border-berry/25"
                            }`}
                          >
                            {c.status} ({c.score}%)
                          </span>
                        </div>
                        <p className="text-[11px] text-ink-secondary leading-relaxed">
                          {c.reasoning}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : activeSavedSuite && activeSavedSuite.summary_metrics?.cases ? (
                <div className="space-y-4 animate-panel">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
                    <div>
                      <span className="text-[11px] font-mono text-ink-muted">Saved Evaluation Run</span>
                      <h3 className="text-sm font-semibold text-ink">{activeSavedSuite.name}</h3>
                    </div>
                    <div className="flex items-center space-x-2">
                      {pastSuites.length > 1 && (
                        <select
                          value={activeSavedSuite.id}
                          onChange={(e) => setSelectedPastSuiteId(e.target.value)}
                          className="input-field px-2 py-1 text-[11px] font-mono"
                          aria-label="Select past run"
                        >
                          {pastSuites.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.passed_cases}/{s.total_cases} ·{" "}
                              {new Date(s.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </option>
                          ))}
                        </select>
                      )}
                      <span className="font-mono text-xs text-sage">
                        {activeSavedSuite.passed_cases}/{activeSavedSuite.total_cases} passed
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-[460px] overflow-y-auto pr-0.5">
                    {activeSavedSuite.summary_metrics.cases.map((c: any) => (
                      <div key={c.id} className="p-3 rounded-xl border border-line bg-canvas text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink truncate">
                            <span className="font-mono text-cobalt mr-1.5">{c.label}</span>
                            {c.name}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${
                              c.status === "PASS"
                                ? "bg-sage/10 text-sage border-sage/25"
                                : "bg-berry/10 text-berry border-berry/25"
                            }`}
                          >
                            {c.status} ({c.score}%)
                          </span>
                        </div>
                        <p className="text-[11px] text-ink-muted">{c.reasoning}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-xs text-ink-muted space-y-2">
                  <FlaskConical className="w-8 h-8 text-cobalt/70" />
                  <p className="font-medium text-ink-secondary">No evaluation run executed yet</p>
                  <p className="max-w-xs">
                    Select your dataset and scoring options on the left, then click Run Evaluation Suite.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CI REGRESSIONS */}
        {activeTab === "regressions" && (
          <div className="space-y-5 animate-panel">
            <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium text-ink">Compare Versions:</span>
                {selectedPromptDetail?.versions?.length >= 2 ? (
                  <>
                    <select
                      value={baseVerId}
                      onChange={(e) => setBaseVerId(e.target.value)}
                      className="input-field px-2.5 py-1.5 text-xs font-mono"
                    >
                      {selectedPromptDetail.versions.map((v: any) => (
                        <option key={v.id} value={v.id}>
                          Baseline: {v.version_label}
                        </option>
                      ))}
                    </select>
                    <span className="text-ink-muted">vs</span>
                    <select
                      value={candVerId}
                      onChange={(e) => setCandVerId(e.target.value)}
                      className="input-field px-2.5 py-1.5 text-xs font-mono"
                    >
                      {selectedPromptDetail.versions.map((v: any) => (
                        <option key={v.id} value={v.id}>
                          Candidate: {v.version_label}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <span className="text-ink-muted">
                    Create at least 2 versions in Prompts to run side-by-side comparisons.
                  </span>
                )}
              </div>

              <button
                onClick={handleRunRegression}
                disabled={runningReg || !baseVerId || !candVerId || !activeDsVersion}
                className="btn-primary px-3.5 py-2 text-xs inline-flex items-center space-x-1.5 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{runningReg ? "Comparing..." : "Run Regression Check"}</span>
              </button>
            </div>

            {selectedReg ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Past Runs List */}
                <div className="lg:col-span-4 surface-card overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-line bg-subtle/50 text-xs font-medium text-ink-secondary">
                    Comparison History ({regressions.length})
                  </div>
                  <div className="divide-y divide-line max-h-[480px] overflow-y-auto">
                    {regressions.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => setSelectedReg(r)}
                        className={`relative w-full text-left p-3.5 text-xs transition-colors block ${
                          selectedReg.id === r.id ? "bg-subtle" : "hover:bg-subtle/40"
                        }`}
                      >
                        {selectedReg.id === r.id && (
                          <span className="absolute left-0 top-2 bottom-2 w-[2.5px] bg-accent rounded-r-full" />
                        )}
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-ink">{r.trigger}</span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                              r.gate_decision === "BLOCK"
                                ? "bg-berry/10 text-berry border-berry/25"
                                : "bg-sage/10 text-sage border-sage/25"
                            }`}
                          >
                            {r.gate_decision}
                          </span>
                        </div>
                        <div className="text-[11px] text-ink-muted mt-1">
                          {new Date(r.created_at).toLocaleString()}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Selected Run Detail */}
                <div className="lg:col-span-8 surface-card p-5 space-y-5">
                  <div className="flex items-start justify-between gap-4 pb-4 border-b border-line">
                    <div>
                      <div className="flex items-center space-x-2">
                        {selectedReg.gate_decision === "BLOCK" ? (
                          <XCircle className="w-4 h-4 text-berry" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-sage" />
                        )}
                        <h3 className="text-sm font-semibold text-ink">
                          Gate Outcome: {selectedReg.gate_decision}
                        </h3>
                      </div>
                      <p className="text-xs text-ink-secondary mt-1">
                        {selectedReg.decision_reason}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-canvas border border-line rounded-xl p-4 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] text-ink-muted uppercase">Wilcoxon p-value</span>
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {selectedReg.wilcoxon_p_value !== null &&
                        selectedReg.wilcoxon_p_value !== undefined
                          ? Number(selectedReg.wilcoxon_p_value).toFixed(4)
                          : "—"}
                      </span>
                      <span className="block text-[10px] font-sans text-ink-muted mt-0.5">
                        {selectedReg.wilcoxon_p_value !== null &&
                        Number(selectedReg.wilcoxon_p_value) < 0.05
                          ? "Statistically significant delta"
                          : "Within noise band"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-ink-muted uppercase">Effect Size (Cliff&apos;s δ)</span>
                      <span className="text-sm font-semibold text-cobalt tabular-nums">
                        {selectedReg.effect_size !== null &&
                        selectedReg.effect_size !== undefined
                          ? Number(selectedReg.effect_size).toFixed(2)
                          : "—"}
                      </span>
                      <span className="block text-[10px] font-sans text-ink-muted mt-0.5">
                        Magnitude across paired cases
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-ink-muted uppercase">Sample Size</span>
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {selectedReg.summary_stats?.sample_size ??
                          selectedReg.case_results?.length ??
                          "—"}
                      </span>
                      <span className="block text-[10px] font-sans text-ink-muted mt-0.5">
                        Evaluated dataset cases
                      </span>
                    </div>
                  </div>

                  {selectedReg.case_results && selectedReg.case_results.length > 0 ? (
                    <div className="border border-line rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-subtle/60 text-ink-muted border-b border-line">
                          <tr>
                            <th className="py-2 px-3 font-medium">Case ID</th>
                            <th className="py-2 px-3 font-medium">Baseline</th>
                            <th className="py-2 px-3 font-medium">Candidate</th>
                            <th className="py-2 px-3 font-medium">Delta</th>
                            <th className="py-2 px-3 font-medium text-right">Verdict</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line font-mono">
                          {selectedReg.case_results.map((cr: any) => (
                            <tr key={cr.id}>
                              <td className="py-2.5 px-3 text-ink-secondary">
                                {cr.dataset_case_id.slice(0, 8)}
                              </td>
                              <td className="py-2.5 px-3">{Number(cr.baseline_score).toFixed(2)}</td>
                              <td className="py-2.5 px-3">{Number(cr.candidate_score).toFixed(2)}</td>
                              <td
                                className={`py-2.5 px-3 ${
                                  cr.delta > 0
                                    ? "text-sage"
                                    : cr.delta < 0
                                    ? "text-berry"
                                    : "text-ink-muted"
                                }`}
                              >
                                {cr.delta >= 0
                                  ? `+${Number(cr.delta).toFixed(2)}`
                                  : Number(cr.delta).toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right capitalize">{cr.case_verdict}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-line bg-canvas text-xs text-ink-muted">
                      Trigger &quot;Run Regression Check&quot; above to inspect individual case deltas.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="surface-card p-10 text-center text-xs text-ink-muted">
                No regression runs recorded yet for this project.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TEST DATASETS */}
        {activeTab === "datasets" && (
          <div className="space-y-5 animate-panel">
            <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  {selectedDataset ? selectedDataset.name : "Test Datasets"}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  {activeDsVersion
                    ? `${activeDsVersion.version_label} · ${activeDsVersion.case_count} cases`
                    : "Create a dataset and add golden test cases."}
                </p>
              </div>
              <div className="flex items-center space-x-2">
                {selectedDataset && (
                  <button
                    onClick={() => setShowImportCases(true)}
                    className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Test Case</span>
                  </button>
                )}
                <button
                  onClick={() => setShowNewDataset(true)}
                  className="btn-primary px-3 py-1.5 text-xs inline-flex items-center space-x-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Dataset</span>
                </button>
              </div>
            </div>

            {selectedDataset && activeDsVersion?.cases?.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 surface-card p-4 space-y-2.5 max-h-[540px] overflow-y-auto">
                  {activeDsVersion.cases.map((c: any, idx: number) => {
                    const isSelected = selectedCase?.id === c.id;
                    const sevClass =
                      c.severity === "blocking"
                        ? "bg-berry/10 text-berry border-berry/25"
                        : c.severity === "major"
                        ? "bg-ochre/10 text-ochre border-ochre/25"
                        : "bg-cobalt/10 text-cobalt border-cobalt/25";
                    return (
                      <button
                        key={c.id}
                        onClick={() => setSelectedCase(c)}
                        className={`relative w-full text-left p-3.5 rounded-xl border text-xs transition-colors block ${
                          isSelected
                            ? "border-line-strong bg-subtle"
                            : "border-line bg-canvas hover:bg-subtle/40"
                        }`}
                      >
                        {isSelected && (
                          <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] bg-accent rounded-r-full" />
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink capitalize">
                            <span className="font-mono text-ink-muted mr-1.5">
                              #{idx + 1}
                            </span>
                            {c.category.replace(/_/g, " ")}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border uppercase ${sevClass}`}
                          >
                            {c.severity}
                          </span>
                        </div>
                        <p className="text-[11px] text-ink-secondary mt-1.5 leading-relaxed">
                          {c.notes || "Test scenario"}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-6 surface-card p-5 space-y-4">
                  {selectedCase ? (
                    <div key={selectedCase.id} className="space-y-4 animate-panel">
                      <div>
                        <span className="text-[11px] font-mono uppercase text-ink-muted block mb-1.5">
                          Input Payload
                        </span>
                        <pre className="bg-code border border-line rounded-xl p-3.5 text-xs text-ink font-mono overflow-x-auto leading-relaxed">
                          {JSON.stringify(selectedCase.input_payload, null, 2)}
                        </pre>
                      </div>
                      <div className="bg-canvas border border-line rounded-xl p-4 text-xs space-y-2.5">
                        <div>
                          <span className="text-ink-muted">Must mention: </span>
                          <span className="font-mono text-sage">
                            {selectedCase.expected_criteria?.must_mention?.join(", ") || "None"}
                          </span>
                        </div>
                        <div>
                          <span className="text-ink-muted">Must not mention: </span>
                          <span className="font-mono text-berry">
                            {selectedCase.expected_criteria?.must_not?.join(", ") || "None"}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-ink-muted p-8 text-center">
                      Select a case to inspect assertions.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="surface-card p-10 text-center text-xs text-ink-muted">
                {loading ? "Loading datasets..." : "No test cases in this dataset yet."}
              </div>
            )}
          </div>
        )}

        {/* Modal: Create Dataset */}
        {showNewDataset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-panel">
            <div className="animate-modal surface-card p-6 max-w-md w-full space-y-4 shadow-2xl border-line-strong">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">Create Dataset</h3>
                <button onClick={() => setShowNewDataset(false)} className="text-ink-muted hover:text-ink">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateDataset} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Name</label>
                  <input
                    type="text"
                    required
                    value={newDsName}
                    onChange={(e) => setNewDsName(e.target.value)}
                    placeholder="Support Edge Cases"
                    className="input-field w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Description</label>
                  <input
                    type="text"
                    value={newDsDesc}
                    onChange={(e) => setNewDsDesc(e.target.value)}
                    placeholder="Curated scenarios for regression testing"
                    className="input-field w-full px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={() => setShowNewDataset(false)} className="btn-secondary px-3 py-1.5 text-xs">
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

        {/* Modal: Add Test Case */}
        {showImportCases && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-panel">
            <div className="animate-modal surface-card p-6 max-w-lg w-full space-y-4 shadow-2xl border-line-strong">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">Add Test Case</h3>
                <button onClick={() => setShowImportCases(false)} className="text-ink-muted hover:text-ink">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleAddCase} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">Input Payload (JSON)</label>
                  <textarea
                    rows={3}
                    required
                    value={caseInputJson}
                    onChange={(e) => setCaseInputJson(e.target.value)}
                    className="input-field w-full p-2.5 text-xs font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">Must Mention (comma-separated)</label>
                    <input
                      type="text"
                      value={caseMustMention}
                      onChange={(e) => setCaseMustMention(e.target.value)}
                      className="input-field w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">Must Not Mention</label>
                    <input
                      type="text"
                      value={caseMustNot}
                      onChange={(e) => setCaseMustNot(e.target.value)}
                      className="input-field w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">Severity</label>
                    <select
                      value={caseSeverity}
                      onChange={(e) => setCaseSeverity(e.target.value as any)}
                      className="input-field w-full px-3 py-1.5 text-xs"
                    >
                      <option value="minor">Minor</option>
                      <option value="major">Major</option>
                      <option value="blocking">Blocking</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">Description</label>
                    <input
                      type="text"
                      value={caseNotes}
                      onChange={(e) => setCaseNotes(e.target.value)}
                      className="input-field w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={() => setShowImportCases(false)} className="btn-secondary px-3 py-1.5 text-xs">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary px-4 py-1.5 text-xs">
                    Save Case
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

export default function EvaluationsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-ink-muted">Loading evaluations...</div>}>
      <EvaluationsContent />
    </Suspense>
  );
}
