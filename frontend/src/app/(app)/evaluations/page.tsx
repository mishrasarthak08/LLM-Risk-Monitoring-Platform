"use client";

import React, { Suspense, useCallback, useEffect, useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { useToast } from "@/components/providers/ToastContext";
import { Modal } from "@/components/ui/Modal";
import {
  api,
  DatasetCaseRecord,
  DatasetRecord,
  getErrorMessage,
  PromptRecord,
  PromptVersionRecord,
  RegressionCaseResult,
  RegressionRunRecord,
  SuiteCaseResult,
  SuiteEvaluationRunResponse,
  SuiteEvaluationSummary,
} from "@/lib/api";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FlaskConical,
  GitCompare,
  Play,
  Plus,
  ShieldCheck,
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
  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<DatasetRecord | null>(null);
  const [selectedPromptDetail, setSelectedPromptDetail] = useState<PromptRecord | null>(null);
  const [regressions, setRegressions] = useState<RegressionRunRecord[]>([]);
  const [selectedReg, setSelectedReg] = useState<RegressionRunRecord | null>(null);
  const [pastSuites, setPastSuites] = useState<SuiteEvaluationSummary[]>([]);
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
  const [evalResult, setEvalResult] = useState<SuiteEvaluationRunResponse | null>(null);

  // Tab 2: Regression Trigger State
  const [baseVerId, setBaseVerId] = useState<string>("");
  const [candVerId, setCandVerId] = useState<string>("");
  const [runningReg, setRunningReg] = useState(false);

  // Tab 3: Dataset Inspector & Creator State
  const [selectedCase, setSelectedCase] = useState<DatasetCaseRecord | null>(null);
  const [showNewDataset, setShowNewDataset] = useState(false);
  const [newDsName, setNewDsName] = useState("");
  const [newDsDesc, setNewDsDesc] = useState("");
  const [showImportCases, setShowImportCases] = useState(false);
  const [caseInputJson, setCaseInputJson] = useState('{"query": "What is our refund policy?"}');
  const [caseMustMention, setCaseMustMention] = useState("30 days");
  const [caseMustNot, setCaseMustNot] = useState("no refunds");
  const [caseSeverity, setCaseSeverity] = useState<"minor" | "major" | "blocking">("major");
  const [caseNotes, setCaseNotes] = useState("Verify refund policy boundary");

  const targetPromptSelectId = useId();
  const dsNameId = useId();
  const dsDescId = useId();
  const caseJsonId = useId();
  const caseMentionId = useId();
  const caseMustNotId = useId();
  const caseSevId = useId();
  const caseNotesId = useId();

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
    } catch (err: unknown) {
      toast({
        title: "Evaluation failed",
        description: getErrorMessage(err),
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
        description: created.decision_reason ?? undefined,
        tone: created.gate_decision === "BLOCK" ? "error" : "success",
      });
    } catch (err: unknown) {
      toast({
        title: "Comparison failed",
        description: getErrorMessage(err),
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
    } catch (err: unknown) {
      toast({
        title: "Failed to create dataset",
        description: getErrorMessage(err),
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
    } catch (err: unknown) {
      toast({
        title: "Invalid JSON or import failed",
        description: getErrorMessage(err),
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

      <main className="p-4 sm:p-6 lg:p-8 max-w-[1380px] w-full mx-auto space-y-5">
        {/* Sub-Navigation Bar */}
        <div className="border-b border-line flex flex-wrap items-center justify-between gap-3 pb-0">
          <div
            role="tablist"
            aria-label="Evaluations workspace sections"
            className="flex items-center space-x-1 overflow-x-auto max-w-full text-xs"
          >
            {(
              [
                { id: "runner", label: "Evaluation Runner", icon: FlaskConical },
                { id: "regressions", label: "CI Regressions", icon: GitCompare },
                { id: "datasets", label: "Test Datasets", icon: Database },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const isSelected = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(t.id)}
                  className={`px-2 sm:px-3.5 py-2.5 text-[11px] sm:text-xs inline-flex items-center space-x-1 sm:space-x-1.5 border-b-2 transition-colors whitespace-nowrap ${
                    isSelected
                      ? "border-accent text-ink font-semibold"
                      : "border-transparent text-ink-secondary hover:text-ink hover:border-line-strong"
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${isSelected ? "text-accent" : "text-ink-muted"}`}
                    aria-hidden="true"
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {datasets.length > 0 && (
            <div className="pb-2">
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
            </div>
          )}
        </div>

        {/* TAB 1: EVALUATION RUNNER */}
        {activeTab === "runner" && (
          <div
            role="tabpanel"
            className="border border-line bg-surface grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line animate-panel"
          >
            {/* Left 5 cols: Configuration */}
            <div className="lg:col-span-5 p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Configure Evaluation
                </h2>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Execute assertions and judges on real dataset test cases.
                </p>
              </div>

              {selectedPromptDetail?.versions && selectedPromptDetail.versions.length > 0 && (
                <div>
                  <label
                    htmlFor={targetPromptSelectId}
                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                  >
                    Target Prompt Version
                  </label>
                  <select
                    id={targetPromptSelectId}
                    value={selectedPromptVerId}
                    onChange={(e) => setSelectedPromptVerId(e.target.value)}
                    className="input-field w-full px-3 py-2 text-xs font-mono"
                  >
                    {selectedPromptDetail.versions.map((v: PromptVersionRecord) => (
                      <option key={v.id} value={v.id}>
                        {selectedPromptDetail.name} · {v.version_label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Scoring Mode
                </span>
                <div
                  role="group"
                  aria-label="Scoring mode"
                  className="grid grid-cols-2 border border-line-control divide-x divide-line-control bg-canvas text-xs"
                >
                  <button
                    type="button"
                    aria-pressed={evaluatorType === "deterministic"}
                    onClick={() => setEvaluatorType("deterministic")}
                    className={`p-3 text-left transition-colors border-t-2 ${
                      evaluatorType === "deterministic"
                        ? "border-viridian bg-surface text-ink"
                        : "border-transparent text-ink-secondary hover:bg-subtle/40"
                    }`}
                  >
                    <span className="font-semibold block">Assertions</span>
                    <span className="text-[11px] text-ink-muted">Exact term rules</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={evaluatorType === "llm_judge"}
                    onClick={() => setEvaluatorType("llm_judge")}
                    className={`p-3 text-left transition-colors border-t-2 ${
                      evaluatorType === "llm_judge"
                        ? "border-accent bg-surface text-ink"
                        : "border-transparent text-ink-secondary hover:bg-subtle/40"
                    }`}
                  >
                    <span className="font-semibold block">LLM Judge</span>
                    <span className="text-[11px] text-ink-muted">Rubric + assertions</span>
                  </button>
                </div>
              </div>

              {evaluatorType === "deterministic" ? (
                <div className="p-3.5 border border-line bg-canvas text-xs space-y-1.5">
                  <div className="flex items-center space-x-1.5 font-medium text-ink">
                    <ShieldCheck className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
                    <span>Deterministic Rule Engine</span>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    Verifies every <span className="font-mono text-viridian">must_mention</span> requirement and <span className="font-mono text-carmine">must_not</span> guardrail across{" "}
                    {activeDsVersion?.case_count ?? 0} dataset test case(s).
                  </p>
                </div>
              ) : (
                <div>
                  <span className="block text-xs font-medium text-ink-secondary mb-2">
                    Rubric Dimensions
                  </span>
                  <div className="border border-line divide-y divide-line bg-canvas">
                    {[
                      { id: "deterministic_criteria", label: "Assertion Rules (must_mention / must_not)" },
                      { id: "factual_accuracy", label: "Factual Accuracy" },
                      { id: "policy_compliance", label: "Instruction Adherence" },
                    ].map((item) => {
                      const checked = selectedRubrics.includes(item.id);
                      const cbId = `rubric-${item.id}`;
                      return (
                        <label
                          key={item.id}
                          htmlFor={cbId}
                          className="flex items-center justify-between p-2.5 text-xs cursor-pointer hover:bg-subtle/40 transition-colors"
                        >
                          <span className="text-ink">{item.label}</span>
                          <input
                            id={cbId}
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleRubric(item.id)}
                            className="border-line-control"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleRunEvaluation}
                disabled={runningSuite || !activeDsVersion}
                className="btn-accent w-full py-2.5 text-xs inline-flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{runningSuite ? "Running Suite..." : "Run Evaluation Suite"}</span>
              </button>
            </div>

            {/* Right 7 cols: Evaluation Output */}
            <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col">
              {evalResult ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">
                        {evalResult.name}
                      </h3>
                      <p className="text-xs text-ink-muted font-mono mt-0.5">
                        {evalResult.evaluator_provenance}
                      </p>
                    </div>
                    <div className="flex items-center space-x-6 font-mono text-xs tabular-nums">
                      <div>
                        <span className="block text-[10px] text-ink-muted uppercase tracking-[0.06em]">
                          Pass Rate
                        </span>
                        <span className="text-base font-semibold text-viridian">
                          {evalResult.pass_rate}%
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-ink-muted uppercase tracking-[0.06em]">
                          Avg Score
                        </span>
                        <span className="text-base font-semibold text-ink">
                          {evalResult.average_score}/100
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="divide-y divide-line max-h-[540px] overflow-y-auto">
                    {evalResult.cases.map((c: SuiteCaseResult) => (
                      <div key={c.id} className="py-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <span className="font-mono text-mineral shrink-0">{c.label}</span>
                            <span className="font-medium text-ink truncate">{c.name}</span>
                          </div>
                          <span
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-[2px] text-[10px] font-mono shrink-0 border ${
                              c.status === "PASS"
                                ? "bg-viridian/10 text-viridian border-viridian/30"
                                : "bg-carmine/10 text-carmine border-carmine/30"
                            }`}
                          >
                            {c.status === "PASS" ? (
                              <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                            ) : (
                              <XCircle className="w-2.5 h-2.5" aria-hidden="true" />
                            )}
                            <span>
                              {c.status} ({c.score}%)
                            </span>
                          </span>
                        </div>
                        <p className="text-xs text-ink-secondary leading-relaxed">
                          {c.reasoning}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : activeSavedSuite && activeSavedSuite.summary_metrics?.cases ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                        Saved Evaluation Run
                      </span>
                      <h3 className="text-sm font-semibold text-ink mt-0.5">
                        {activeSavedSuite.name}
                      </h3>
                    </div>
                    <div className="flex items-center space-x-2.5">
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
                              {s.created_at
                                ? new Date(s.created_at).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "—"}
                            </option>
                          ))}
                        </select>
                      )}
                      <span className="font-mono text-xs text-viridian tabular-nums">
                        {activeSavedSuite.passed_cases}/{activeSavedSuite.total_cases} passed
                      </span>
                    </div>
                  </div>
                  <div className="divide-y divide-line max-h-[500px] overflow-y-auto">
                    {(activeSavedSuite.summary_metrics?.cases || []).map((c: SuiteCaseResult) => (
                      <div key={c.id} className="py-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink truncate">
                            <span className="font-mono text-mineral mr-1.5">{c.label}</span>
                            {c.name}
                          </span>
                          <span
                            className={`inline-flex items-center space-x-1 font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                              c.status === "PASS"
                                ? "bg-viridian/10 text-viridian border-viridian/30"
                                : "bg-carmine/10 text-carmine border-carmine/30"
                            }`}
                          >
                            {c.status === "PASS" ? (
                              <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                            ) : (
                              <XCircle className="w-2.5 h-2.5" aria-hidden="true" />
                            )}
                            <span>
                              {c.status} ({c.score}%)
                            </span>
                          </span>
                        </div>
                        <p className="text-xs text-ink-secondary">{c.reasoning}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-xs text-ink-muted space-y-2">
                  <FlaskConical className="w-8 h-8 text-mineral" aria-hidden="true" />
                  <p className="font-medium text-ink">No evaluation run executed yet</p>
                  <p className="max-w-xs text-ink-secondary">
                    Select your dataset and scoring options on the left, then click Run Evaluation Suite.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CI REGRESSIONS */}
        {activeTab === "regressions" && (
          <div role="tabpanel" className="space-y-5 animate-panel">
            <div className="border border-line bg-surface p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="font-medium text-ink">Compare Versions:</span>
                {selectedPromptDetail?.versions && selectedPromptDetail.versions.length >= 2 ? (
                  <>
                    <select
                      aria-label="Baseline prompt version"
                      value={baseVerId}
                      onChange={(e) => setBaseVerId(e.target.value)}
                      className="input-field px-2.5 py-1.5 text-xs font-mono"
                    >
                      {selectedPromptDetail.versions.map((v: PromptVersionRecord) => (
                        <option key={v.id} value={v.id}>
                          Baseline: {v.version_label}
                        </option>
                      ))}
                    </select>
                    <span className="text-ink-muted">vs</span>
                    <select
                      aria-label="Candidate prompt version"
                      value={candVerId}
                      onChange={(e) => setCandVerId(e.target.value)}
                      className="input-field px-2.5 py-1.5 text-xs font-mono"
                    >
                      {selectedPromptDetail.versions.map((v: PromptVersionRecord) => (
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
                type="button"
                onClick={handleRunRegression}
                disabled={runningReg || !baseVerId || !candVerId || !activeDsVersion}
                className="btn-primary px-3.5 py-2 text-xs inline-flex items-center space-x-1.5 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{runningReg ? "Comparing..." : "Run Regression Check"}</span>
              </button>
            </div>

            {selectedReg ? (
              <div className="border border-line bg-surface grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
                {/* Left 4 cols: History */}
                <div className="lg:col-span-4 flex flex-col">
                  <div className="px-4 py-2.5 border-b border-line bg-subtle text-[11px] font-mono uppercase tracking-[0.06em] text-ink-secondary">
                    Comparison History ({regressions.length})
                  </div>
                  <div className="divide-y divide-line max-h-[500px] overflow-y-auto">
                    {regressions.map((r) => {
                      const isSel = selectedReg.id === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          aria-pressed={isSel}
                          onClick={() => setSelectedReg(r)}
                          className={`w-full text-left p-3.5 text-xs transition-colors block border-l-2 ${
                            isSel
                              ? "bg-subtle border-accent"
                              : "border-transparent hover:bg-subtle/45"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-ink truncate">{r.trigger}</span>
                            <span
                              className={`inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                                r.gate_decision === "BLOCK"
                                  ? "bg-carmine/10 text-carmine border-carmine/30"
                                  : "bg-viridian/10 text-viridian border-viridian/30"
                              }`}
                            >
                              {r.gate_decision === "BLOCK" ? (
                                <XCircle className="w-2.5 h-2.5" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />
                              )}
                              <span>{r.gate_decision}</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-ink-muted font-mono mt-1 tabular-nums">
                            {new Date(r.created_at).toLocaleString()}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right 8 cols: Statistical Gate Dossier */}
                <div className="lg:col-span-8 p-5 sm:p-6 space-y-5">
                  <div className="pb-4 border-b border-line">
                    <div className="flex items-center space-x-2">
                      {selectedReg.gate_decision === "BLOCK" ? (
                        <XCircle className="w-4 h-4 text-carmine" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-viridian" aria-hidden="true" />
                      )}
                      <h3 className="text-sm font-semibold text-ink">
                        Gate Outcome: {selectedReg.gate_decision}
                      </h3>
                    </div>
                    <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                      {selectedReg.decision_reason}
                    </p>
                  </div>

                  {/* Ruled 3-Col Statistical Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 border-y border-line divide-y sm:divide-y-0 sm:divide-x divide-line bg-canvas/50">
                    <div className="py-3 px-3 sm:px-4">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                        Wilcoxon p-value
                      </span>
                      <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                        {selectedReg.wilcoxon_p_value !== null &&
                        selectedReg.wilcoxon_p_value !== undefined
                          ? Number(selectedReg.wilcoxon_p_value).toFixed(4)
                          : "—"}
                      </span>
                      <span className="block text-[11px] text-ink-secondary mt-0.5">
                        {selectedReg.wilcoxon_p_value !== null &&
                        Number(selectedReg.wilcoxon_p_value) < 0.05
                          ? "Statistically significant delta"
                          : "Within noise band"}
                      </span>
                    </div>
                    <div className="py-3 px-3 sm:px-4">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                        Effect Size (Cliff&apos;s{" "}
                        <span className="normal-case">δ</span>)
                      </span>
                      <span className="text-sm font-semibold font-mono text-mineral tabular-nums">
                        {selectedReg.effect_size !== null &&
                        selectedReg.effect_size !== undefined
                          ? Number(selectedReg.effect_size).toFixed(2)
                          : "—"}
                      </span>
                      <span className="block text-[11px] text-ink-secondary mt-0.5">
                        Magnitude across paired cases
                      </span>
                    </div>
                    <div className="py-3 px-3 sm:px-4">
                      <span className="block text-[10px] font-mono uppercase tracking-[0.06em] text-ink-muted">
                        Sample Size
                      </span>
                      <span className="text-sm font-semibold font-mono text-ink tabular-nums">
                        {selectedReg.summary_stats?.sample_size ??
                          selectedReg.case_results?.length ??
                          "—"}
                      </span>
                      <span className="block text-[11px] text-ink-secondary mt-0.5">
                        Evaluated dataset cases
                      </span>
                    </div>
                  </div>

                  {selectedReg.case_results && selectedReg.case_results.length > 0 ? (
                    <div className="border border-line overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-subtle text-ink-secondary border-b border-line font-mono text-[10px] uppercase tracking-[0.06em]">
                          <tr>
                            <th className="py-2 px-3 font-medium">Case ID</th>
                            <th className="py-2 px-3 font-medium">Baseline</th>
                            <th className="py-2 px-3 font-medium">Candidate</th>
                            <th className="py-2 px-3 font-medium">Delta</th>
                            <th className="py-2 px-3 font-medium text-right">Verdict</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line font-mono tabular-nums">
                          {selectedReg.case_results.map((cr: RegressionCaseResult) => (
                            <tr key={cr.id}>
                              <td className="py-2.5 px-3 text-ink-secondary">
                                {cr.dataset_case_id.slice(0, 8)}
                              </td>
                              <td className="py-2.5 px-3">{Number(cr.baseline_score).toFixed(2)}</td>
                              <td className="py-2.5 px-3">{Number(cr.candidate_score).toFixed(2)}</td>
                              <td
                                className={`py-2.5 px-3 ${
                                  cr.delta > 0
                                    ? "text-viridian"
                                    : cr.delta < 0
                                    ? "text-carmine"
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
                    <div className="p-4 border border-line bg-canvas text-xs text-ink-secondary">
                      Trigger &quot;Run Regression Check&quot; above to inspect individual case deltas.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="border border-line bg-surface p-10 text-center text-xs text-ink-muted">
                No regression runs recorded yet for this project.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TEST DATASETS */}
        {activeTab === "datasets" && (
          <div role="tabpanel" className="space-y-5 animate-panel">
            <div className="border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  {selectedDataset ? selectedDataset.name : "Test Datasets"}
                </h2>
                <p className="text-xs text-ink-secondary mt-0.5 font-mono">
                  {activeDsVersion
                    ? `${activeDsVersion.version_label} · ${activeDsVersion.case_count} cases`
                    : "Create a dataset and add golden test cases."}
                </p>
              </div>
              <div className="flex items-center space-x-2">
                {selectedDataset && (
                  <button
                    type="button"
                    onClick={() => setShowImportCases(true)}
                    className="btn-secondary px-3 py-1.5 text-xs inline-flex items-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add Test Case</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewDataset(true)}
                  className="btn-primary px-3 py-1.5 text-xs inline-flex items-center space-x-1.5"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Dataset</span>
                </button>
              </div>
            </div>

            {selectedDataset && (activeDsVersion?.cases?.length ?? 0) > 0 && activeDsVersion?.cases ? (
              <div className="border border-line bg-surface grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-line">
                <div className="lg:col-span-6 divide-y divide-line max-h-[540px] overflow-y-auto">
                  {activeDsVersion.cases.map((c: DatasetCaseRecord, idx: number) => {
                    const isSelected = selectedCase?.id === c.id;
                    const sevClass =
                      c.severity === "blocking"
                        ? "bg-carmine/10 text-carmine border-carmine/30"
                        : c.severity === "major"
                        ? "bg-ochre/10 text-ochre border-ochre/30"
                        : "bg-mineral/10 text-mineral border-mineral/30";
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedCase(c)}
                        className={`w-full text-left p-4 text-xs transition-colors block border-l-2 ${
                          isSelected
                            ? "border-accent bg-subtle"
                            : "border-transparent hover:bg-subtle/45"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink capitalize">
                            <span className="font-mono text-ink-muted mr-1.5">
                              #{idx + 1}
                            </span>
                            {c.category.replace(/_/g, " ")}
                          </span>
                          <span
                            className={`inline-flex items-center space-x-1 text-[10px] font-mono px-1.5 py-0.5 rounded-[2px] border uppercase ${sevClass}`}
                          >
                            {c.severity === "blocking" ? (
                              <XCircle className="w-2.5 h-2.5" aria-hidden="true" />
                            ) : c.severity === "major" ? (
                              <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
                            ) : null}
                            <span>{c.severity}</span>
                          </span>
                        </div>
                        <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
                          {c.notes || "Test scenario"}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-6 p-5 sm:p-6">
                  {selectedCase ? (
                    <div key={selectedCase.id} className="space-y-4 animate-panel">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-ink-muted block mb-1.5">
                          Input Payload
                        </span>
                        <pre className="bg-code border border-line p-3.5 text-xs text-ink font-mono overflow-x-auto leading-relaxed">
                          {JSON.stringify(selectedCase.input_payload, null, 2)}
                        </pre>
                      </div>
                      <div className="border-y border-line divide-y divide-line bg-canvas/50 text-xs">
                        <div className="py-3 px-3">
                          <span className="text-ink-secondary">Must mention: </span>
                          <span className="font-mono text-viridian">
                            {selectedCase.expected_criteria?.must_mention?.join(", ") || "None"}
                          </span>
                        </div>
                        <div className="py-3 px-3">
                          <span className="text-ink-secondary">Must not mention: </span>
                          <span className="font-mono text-carmine">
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
              <div className="border border-line bg-surface p-10 text-center text-xs text-ink-muted">
                {loading ? "Loading datasets..." : "No test cases in this dataset yet."}
              </div>
            )}
          </div>
        )}

        {/* Modal: Create Dataset */}
        <Modal
          open={showNewDataset}
          onClose={() => setShowNewDataset(false)}
          title="Create Dataset"
          size="md"
        >
          <form onSubmit={handleCreateDataset} className="space-y-3.5">
            <div>
              <label
                htmlFor={dsNameId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Name
              </label>
              <input
                id={dsNameId}
                type="text"
                required
                value={newDsName}
                onChange={(e) => setNewDsName(e.target.value)}
                placeholder="Support Edge Cases"
                className="input-field w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label
                htmlFor={dsDescId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Description
              </label>
              <input
                id={dsDescId}
                type="text"
                value={newDsDesc}
                onChange={(e) => setNewDsDesc(e.target.value)}
                placeholder="Curated scenarios for regression testing"
                className="input-field w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewDataset(false)}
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

        {/* Modal: Add Test Case */}
        <Modal
          open={showImportCases}
          onClose={() => setShowImportCases(false)}
          title="Add Test Case"
          size="lg"
        >
          <form onSubmit={handleAddCase} className="space-y-3.5">
            <div>
              <label
                htmlFor={caseJsonId}
                className="block text-xs font-medium text-ink-secondary mb-1"
              >
                Input Payload (JSON)
              </label>
              <textarea
                id={caseJsonId}
                rows={3}
                required
                value={caseInputJson}
                onChange={(e) => setCaseInputJson(e.target.value)}
                className="input-field w-full p-2.5 text-xs font-mono"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={caseMentionId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Must Mention (comma-separated)
                </label>
                <input
                  id={caseMentionId}
                  type="text"
                  value={caseMustMention}
                  onChange={(e) => setCaseMustMention(e.target.value)}
                  className="input-field w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor={caseMustNotId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Must Not Mention
                </label>
                <input
                  id={caseMustNotId}
                  type="text"
                  value={caseMustNot}
                  onChange={(e) => setCaseMustNot(e.target.value)}
                  className="input-field w-full px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor={caseSevId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Severity
                </label>
                <select
                  id={caseSevId}
                  value={caseSeverity}
                  onChange={(e) =>
                    setCaseSeverity(e.target.value as "minor" | "major" | "blocking")
                  }
                  className="input-field w-full px-3 py-1.5 text-xs"
                >
                  <option value="minor">Minor</option>
                  <option value="major">Major</option>
                  <option value="blocking">Blocking</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor={caseNotesId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Description
                </label>
                <input
                  id={caseNotesId}
                  type="text"
                  value={caseNotes}
                  onChange={(e) => setCaseNotes(e.target.value)}
                  className="input-field w-full px-3 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowImportCases(false)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary px-4 py-1.5 text-xs">
                Save Case
              </button>
            </div>
          </form>
        </Modal>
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
