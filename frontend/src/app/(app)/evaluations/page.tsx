"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { useProject } from "@/components/providers/ProjectContext";
import { api } from "@/lib/api";
import {
  CheckCircle2,
  Database,
  FlaskConical,
  GitCompare,
  Play,
  Plus,
  X,
  XCircle,
} from "lucide-react";

function EvaluationsContent() {
  const { activeProject } = useProject();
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
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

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

      setPastSuites(Array.isArray(suiteList) ? suiteList : []);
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
        setNotice({ type: "error", text: "Keep at least one evaluation criterion selected." });
        return;
      }
      setSelectedRubrics(selectedRubrics.filter((r) => r !== name));
    } else {
      setSelectedRubrics([...selectedRubrics, name]);
    }
  };

  const handleRunEvaluation = async () => {
    if (!activeDsVersion) {
      setNotice({ type: "error", text: "Create or select a dataset with test cases first." });
      return;
    }
    setNotice(null);
    setRunningSuite(true);
    try {
      const res = await api.runSuiteEvaluation({
        dataset_version_id: activeDsVersion.id,
        prompt_version_id: selectedPromptVerId || undefined,
        name: `${selectedDataset.name} Evaluation`,
        evaluator_type: evaluatorType,
        dimensions: selectedRubrics,
      });
      setEvalResult(res);
      const updated = await api.getSuiteEvaluations().catch(() => []);
      setPastSuites(updated);
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Evaluation failed." });
    } finally {
      setRunningSuite(false);
    }
  };

  const handleRunRegression = async () => {
    if (!activeDsVersion || !baseVerId || !candVerId) {
      setNotice({ type: "error", text: "Select a dataset and both prompt versions to compare." });
      return;
    }
    setNotice(null);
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
      setNotice({ type: "success", text: `Comparison complete: ${created.gate_decision}` });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to execute comparison." });
    } finally {
      setRunningReg(false);
    }
  };

  const handleCreateDataset = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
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
      setNotice({ type: "success", text: `Dataset "${ds.name}" created.` });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Failed to create dataset." });
    }
  };

  const handleAddCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDataset) return;
    setNotice(null);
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
      setNotice({ type: "success", text: "Test case added as a new dataset version." });
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "Invalid JSON or import error." });
    }
  };

  return (
    <>
      <Header
        title="Evaluations"
        subtitle="Run evaluations, compare prompt versions, and manage test datasets"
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
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} aria-label="Dismiss">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Sub-Navigation Tabs */}
        <div className="flex items-center justify-between flex-wrap gap-3 border-b border-line pb-3">
          <div className="flex items-center space-x-1 bg-surface border border-line rounded-lg p-1 text-xs">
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
                  className={`px-3 py-1.5 rounded-md font-medium inline-flex items-center space-x-1.5 focus:outline-none ${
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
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
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      evaluatorType === "deterministic"
                        ? "border-accent bg-accent/10 text-ink"
                        : "border-line bg-canvas text-ink-secondary"
                    }`}
                  >
                    <span className="font-medium block">Assertions</span>
                    <span className="text-[11px] text-ink-muted">Exact term rules</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEvaluatorType("llm_judge")}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      evaluatorType === "llm_judge"
                        ? "border-accent bg-accent/10 text-ink"
                        : "border-line bg-canvas text-ink-secondary"
                    }`}
                  >
                    <span className="font-medium block">LLM Judge</span>
                    <span className="text-[11px] text-ink-muted">Rubric + assertions</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-2">
                  Criteria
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
                        className="flex items-center justify-between p-2.5 rounded-lg border border-line bg-canvas text-xs cursor-pointer"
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

              <button
                onClick={handleRunEvaluation}
                disabled={runningSuite || !activeDsVersion}
                className="btn-primary w-full py-2.5 text-xs inline-flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{runningSuite ? "Running Suite..." : "Run Evaluation Suite"}</span>
              </button>
            </div>

            {/* Output Results */}
            <div className="lg:col-span-7 surface-card p-5 flex flex-col space-y-5">
              {evalResult ? (
                <>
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
                        <span className="text-base font-semibold text-emerald-500">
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

                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                    {evalResult.cases.map((c: any) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-lg border border-line bg-canvas text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0">
                            <span className="font-mono text-ink-muted shrink-0">{c.label}</span>
                            <span className="font-medium text-ink truncate">{c.name}</span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono shrink-0 border ${
                              c.status === "PASS"
                                ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                : "bg-rose-500/10 text-rose-400 border-rose-500/20"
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
                </>
              ) : pastSuites.length > 0 && pastSuites[0].summary_metrics?.cases ? (
                <>
                  <div className="flex items-center justify-between pb-3 border-b border-line">
                    <div>
                      <span className="text-[11px] font-mono text-ink-muted">Latest saved run</span>
                      <h3 className="text-sm font-semibold text-ink">{pastSuites[0].name}</h3>
                    </div>
                    <span className="font-mono text-xs text-emerald-500">
                      {pastSuites[0].passed_cases}/{pastSuites[0].total_cases} passed
                    </span>
                  </div>
                  <div className="space-y-2 max-h-[460px] overflow-y-auto">
                    {pastSuites[0].summary_metrics.cases.map((c: any) => (
                      <div key={c.id} className="p-3 rounded-lg border border-line bg-canvas text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-ink">{c.label} · {c.name}</span>
                          <span className="font-mono text-[11px] text-ink-secondary">{c.status} ({c.score}%)</span>
                        </div>
                        <p className="text-[11px] text-ink-muted">{c.reasoning}</p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-xs text-ink-muted space-y-2">
                  <FlaskConical className="w-8 h-8 text-ink-muted/60" />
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
          <div className="space-y-5">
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
                        className={`w-full text-left p-3.5 text-xs transition-colors block ${
                          selectedReg.id === r.id ? "bg-subtle" : "hover:bg-subtle/40"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-ink">{r.trigger}</span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                              r.gate_decision === "BLOCK"
                                ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                                : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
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
                          <XCircle className="w-4 h-4 text-rose-400" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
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

                  <div className="grid grid-cols-3 gap-3 bg-canvas border border-line rounded-lg p-3.5 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] text-ink-muted uppercase">Wilcoxon p-value</span>
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {selectedReg.wilcoxon_p_value !== null && selectedReg.wilcoxon_p_value !== undefined
                          ? Number(selectedReg.wilcoxon_p_value).toFixed(4)
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-ink-muted uppercase">Effect Size (Cliff&apos;s δ)</span>
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {selectedReg.effect_size !== null && selectedReg.effect_size !== undefined
                          ? Number(selectedReg.effect_size).toFixed(2)
                          : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-ink-muted uppercase">Sample Size</span>
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {selectedReg.summary_stats?.sample_size ?? selectedReg.case_results?.length ?? "—"}
                      </span>
                    </div>
                  </div>

                  {selectedReg.case_results && selectedReg.case_results.length > 0 ? (
                    <div className="border border-line rounded-lg overflow-hidden">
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
                              <td className="py-2 px-3 text-ink-secondary">
                                {cr.dataset_case_id.slice(0, 8)}
                              </td>
                              <td className="py-2 px-3">{Number(cr.baseline_score).toFixed(2)}</td>
                              <td className="py-2 px-3">{Number(cr.candidate_score).toFixed(2)}</td>
                              <td className="py-2 px-3">
                                {cr.delta >= 0 ? `+${Number(cr.delta).toFixed(2)}` : Number(cr.delta).toFixed(2)}
                              </td>
                              <td className="py-2 px-3 text-right capitalize">{cr.case_verdict}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 rounded-lg border border-line bg-canvas text-xs text-ink-muted">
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
          <div className="space-y-5">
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
                  {activeDsVersion.cases.map((c: any) => (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCase(c)}
                      className={`w-full text-left p-3.5 rounded-lg border text-xs transition-colors block ${
                        selectedCase?.id === c.id
                          ? "border-line-strong bg-subtle"
                          : "border-line bg-canvas hover:bg-subtle/40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-ink capitalize">
                          {c.category.replace("_", " ")}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle border border-line text-ink-secondary uppercase">
                          {c.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-secondary mt-1.5">
                        {c.notes || "Test scenario"}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="lg:col-span-6 surface-card p-5 space-y-4">
                  {selectedCase ? (
                    <>
                      <div>
                        <span className="text-[11px] text-ink-muted block mb-1.5">
                          Input Payload
                        </span>
                        <pre className="bg-code border border-line rounded-lg p-3 text-xs text-ink font-mono overflow-x-auto">
                          {JSON.stringify(selectedCase.input_payload, null, 2)}
                        </pre>
                      </div>
                      <div className="bg-canvas border border-line rounded-lg p-3.5 text-xs space-y-2">
                        <div>
                          <span className="text-ink-muted">Must mention: </span>
                          <span className="font-mono text-emerald-500">
                            {selectedCase.expected_criteria?.must_mention?.join(", ") || "None"}
                          </span>
                        </div>
                        <div>
                          <span className="text-ink-muted">Must not mention: </span>
                          <span className="font-mono text-rose-400">
                            {selectedCase.expected_criteria?.must_not?.join(", ") || "None"}
                          </span>
                        </div>
                      </div>
                    </>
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="surface-card p-6 max-w-md w-full space-y-4 shadow-xl">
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="surface-card p-6 max-w-lg w-full space-y-4 shadow-xl">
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
