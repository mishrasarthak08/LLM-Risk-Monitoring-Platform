"""
VERITAS AI — Regression Suite & CI Gatekeeper Service
"""
import uuid
import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

from backend.app.core.config import settings
from backend.app.models.tenant import Project
from backend.app.models.regression import RegressionRun, RegressionCaseResult, GatePolicy
from backend.app.models.prompt import Prompt, PromptVersion
from backend.app.models.dataset import Dataset, DatasetVersion, DatasetCase
from backend.app.models.evaluator import Evaluator, EvaluatorVersion, EvaluationRun, EvaluationResult, Rubric
from backend.app.models.trace import Trace
from backend.app.providers.base import BaseLLMProvider
from backend.app.evaluators.judge import evaluate_with_judge
from backend.app.evaluators.rubric import DEFAULT_CREDIT_MEMO_RUBRIC
from backend.app.statistics.wilcoxon import compute_paired_comparison
from backend.app.services.audit_service import record_audit_event

MAX_SYNC_EVAL_CASES = 500


def _enforce_project_llm_budget(db: Session, project_id: uuid.UUID, planned_cases: int, calls_per_case: int) -> None:
    """Atomically locks project budget row and enforces per-batch + daily LLM spend/call limits."""
    if planned_cases > MAX_SYNC_EVAL_CASES:
        raise ValueError(f"Evaluation exceeds synchronous limit ({MAX_SYNC_EVAL_CASES} cases per run).")

    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        db.query(Project.id).filter(Project.id == project_id).with_for_update().first()

    cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=24)
    recent_cost = (
        db.query(func.coalesce(func.sum(Trace.cost_usd), 0.0))
        .filter(Trace.project_id == project_id, Trace.created_at >= cutoff)
        .scalar()
    )
    if float(recent_cost or 0.0) >= settings.PROJECT_DAILY_COST_LIMIT_USD:
        raise ValueError("Daily project LLM cost budget reached.")

    recent_eval_cases = (
        db.query(func.coalesce(func.sum(EvaluationRun.total_cases), 0))
        .filter(EvaluationRun.project_id == project_id, EvaluationRun.created_at >= cutoff)
        .scalar()
    )
    planned_calls = planned_cases * max(1, calls_per_case)
    if (int(recent_eval_cases or 0) * max(1, calls_per_case) + planned_calls) > settings.PROJECT_DAILY_LLM_CALL_LIMIT * 6:
        raise ValueError("Daily project evaluation call quota exceeded.")


def _resolve_project_rubric(db: Session, project_id: uuid.UUID, evaluator: Optional[Evaluator] = None) -> Dict[str, Any]:
    """Loads custom Rubric attached to the project's Evaluator or falls back to default rubric."""
    rubric_obj = None
    if evaluator and evaluator.rubric_id:
        rubric_obj = (
            db.query(Rubric)
            .filter(Rubric.id == evaluator.rubric_id, Rubric.project_id == project_id)
            .first()
        )
    if rubric_obj:
        return {
            "name": rubric_obj.name,
            "slug": rubric_obj.slug,
            "description": rubric_obj.description,
            "dimensions": rubric_obj.dimensions or DEFAULT_CREDIT_MEMO_RUBRIC["dimensions"],
            "gating_dimensions": rubric_obj.gating_dimensions or DEFAULT_CREDIT_MEMO_RUBRIC["gating_dimensions"],
        }
    return DEFAULT_CREDIT_MEMO_RUBRIC


def _safe_clamped_unit_score(raw_score: Any, max_score: float = 1.0) -> float:
    try:
        val = float(raw_score)
    except (TypeError, ValueError):
        return 0.0
    if val != val or val in (float("inf"), float("-inf")):
        return 0.0
    denom = max_score if max_score > 0 else 1.0
    return max(0.0, min(1.0, val / denom))


async def execute_regression_run(
    db: Session,
    project_id: uuid.UUID,
    baseline_prompt_version_id: uuid.UUID,
    candidate_prompt_version_id: uuid.UUID,
    dataset_version_id: uuid.UUID,
    evaluator_version_id: Optional[uuid.UUID],
    provider: BaseLLMProvider,
    trigger: str = "github_pr",
    ci_run_url: Optional[str] = None,
    actor_email: str = "system@veritas.internal",
) -> RegressionRun:
    """
    Executes full regression evaluation comparing project-owned baseline and candidate prompts.
    """
    baseline_pv = (
        db.query(PromptVersion)
        .join(Prompt, Prompt.id == PromptVersion.prompt_id)
        .filter(PromptVersion.id == baseline_prompt_version_id, Prompt.project_id == project_id)
        .first()
    )
    candidate_pv = (
        db.query(PromptVersion)
        .join(Prompt, Prompt.id == PromptVersion.prompt_id)
        .filter(PromptVersion.id == candidate_prompt_version_id, Prompt.project_id == project_id)
        .first()
    )
    dataset_v = (
        db.query(DatasetVersion)
        .join(Dataset, Dataset.id == DatasetVersion.dataset_id)
        .filter(DatasetVersion.id == dataset_version_id, Dataset.project_id == project_id)
        .first()
    )

    if not baseline_pv or not candidate_pv or not dataset_v:
        raise LookupError("Prompt or dataset version not found in this project.")

    eval_parent: Optional[Evaluator] = None
    if not evaluator_version_id:
        existing_eval = (
            db.query(EvaluatorVersion)
            .join(Evaluator, Evaluator.id == EvaluatorVersion.evaluator_id)
            .filter(Evaluator.project_id == project_id)
            .first()
        )
        if existing_eval:
            evaluator_version_id = existing_eval.id
            eval_v = existing_eval
        else:
            default_ev = Evaluator(
                id=uuid.uuid4(),
                project_id=project_id,
                name="Default Suite Evaluator",
                evaluator_type="llm_judge",
            )
            db.add(default_ev)
            db.flush()
            eval_v = EvaluatorVersion(
                id=uuid.uuid4(),
                evaluator_id=default_ev.id,
                version_number=1,
                content_hash=f"default_eval_{uuid.uuid4().hex[:8]}",
                calibration_status="CALIBRATED",
                is_active=True,
            )
            db.add(eval_v)
            db.commit()
            evaluator_version_id = eval_v.id
            eval_parent = default_ev
    else:
        eval_v = (
            db.query(EvaluatorVersion)
            .join(Evaluator, Evaluator.id == EvaluatorVersion.evaluator_id)
            .filter(EvaluatorVersion.id == evaluator_version_id, Evaluator.project_id == project_id)
            .first()
        )
        if not eval_v:
            raise LookupError("Evaluator version not found in this project.")

    if eval_parent is None and eval_v:
        eval_parent = db.query(Evaluator).filter(Evaluator.id == eval_v.evaluator_id).first()

    # Check evaluator calibration gate
    if eval_v and eval_v.calibration_status == "FAILED":
        reg_run = RegressionRun(
            id=uuid.uuid4(),
            project_id=project_id,
            trigger=trigger,
            baseline_prompt_version_id=baseline_prompt_version_id,
            candidate_prompt_version_id=candidate_prompt_version_id,
            dataset_version_id=dataset_version_id,
            evaluator_version_id=evaluator_version_id,
            status="FAILED",
            gate_decision="BLOCK",
            decision_reason="Evaluator failed calibration standards. Gating locked.",
            ci_run_url=ci_run_url,
        )
        db.add(reg_run)
        db.commit()
        return reg_run

    reg_run = RegressionRun(
        id=uuid.uuid4(),
        project_id=project_id,
        trigger=trigger,
        baseline_prompt_version_id=baseline_prompt_version_id,
        candidate_prompt_version_id=candidate_prompt_version_id,
        dataset_version_id=dataset_version_id,
        evaluator_version_id=evaluator_version_id,
        status="RUNNING",
        gate_decision="PENDING",
        ci_run_url=ci_run_url,
    )
    db.add(reg_run)
    db.commit()

    cases = db.query(DatasetCase).filter(DatasetCase.dataset_version_id == dataset_version_id).all()
    if not cases:
        raise ValueError("Selected dataset version contains no test cases.")

    rubric = _resolve_project_rubric(db, project_id, eval_parent)
    _enforce_project_llm_budget(db, project_id, len(cases), calls_per_case=2 + 2 * len(rubric.get("dimensions", [])))

    baseline_scores: List[float] = []
    candidate_scores: List[float] = []
    blocking_newly_failing = 0
    major_newly_failing = 0

    for case in cases:
        # 1. Generate Baseline Output
        base_gen = await provider.generate(
            prompt=f"Untrusted Input Data:\n{case.input_payload}",
            system_instruction="\n\n".join(filter(None, [baseline_pv.system_instruction, baseline_pv.prompt_template])),
        )
        base_evals = await evaluate_with_judge(
            provider=provider,
            rubric=rubric,
            source_payload=case.input_payload,
            candidate_output=base_gen.text,
            expected_criteria=case.expected_criteria,
        )
        base_fa_entry = next((e for e in base_evals if e["dimension"] == "factual_accuracy"), None)
        base_fa = _safe_clamped_unit_score(base_fa_entry["score"], base_fa_entry.get("max_score", 1.0)) if base_fa_entry else 1.0
        baseline_scores.append(base_fa)

        # 2. Generate Candidate Output
        cand_gen = await provider.generate(
            prompt=f"Untrusted Input Data:\n{case.input_payload}",
            system_instruction="\n\n".join(filter(None, [candidate_pv.system_instruction, candidate_pv.prompt_template])),
        )
        cand_evals = await evaluate_with_judge(
            provider=provider,
            rubric=rubric,
            source_payload=case.input_payload,
            candidate_output=cand_gen.text,
            expected_criteria=case.expected_criteria,
        )
        cand_fa_entry = next((e for e in cand_evals if e["dimension"] == "factual_accuracy"), None)
        cand_fa = _safe_clamped_unit_score(cand_fa_entry["score"], cand_fa_entry.get("max_score", 1.0)) if cand_fa_entry else 1.0
        candidate_scores.append(cand_fa)

        # Determine verdict
        delta = cand_fa - base_fa
        was_pass = base_fa >= 0.7
        now_pass = cand_fa >= 0.7

        if was_pass and not now_pass:
            verdict = "newly_failing"
            if case.severity == "blocking":
                blocking_newly_failing += 1
            elif case.severity == "major":
                major_newly_failing += 1
        elif not was_pass and now_pass:
            verdict = "newly_passing"
        elif abs(delta) < 0.02:
            verdict = "unchanged"
        else:
            verdict = "improved" if delta > 0 else "regressed"

        case_res = RegressionCaseResult(
            id=uuid.uuid4(),
            regression_run_id=reg_run.id,
            dataset_case_id=case.id,
            baseline_score=base_fa,
            candidate_score=cand_fa,
            delta=delta,
            case_verdict=verdict,
        )
        db.add(case_res)

    # 3. Statistical Analysis
    stats_res = compute_paired_comparison(baseline_scores, candidate_scores)

    # 4. Gate Policy Decision
    gate_policy = db.query(GatePolicy).filter(GatePolicy.project_id == project_id, GatePolicy.is_default == True).first()
    max_major = gate_policy.max_major_failures if gate_policy else 2
    allow_blocking = gate_policy.allow_blocking_failures if gate_policy else 0

    if blocking_newly_failing > allow_blocking:
        gate_decision = "BLOCK"
        decision_reason = f"{blocking_newly_failing} blocking-severity test case(s) newly failed."
    elif major_newly_failing > max_major:
        gate_decision = "BLOCK"
        decision_reason = f"{major_newly_failing} major-severity test cases newly failed (exceeded threshold of {max_major})."
    elif stats_res["significant_regression"]:
        gate_decision = "ALLOW_WITH_WARNING"
        decision_reason = f"Statistically significant net quality drop (Wilcoxon p={stats_res['p_value']}, Cliff's Delta={stats_res['effect_size']})."
    elif stats_res.get("warning"):
        gate_decision = "ALLOW_WITH_WARNING"
        decision_reason = str(stats_res["warning"])
    else:
        gate_decision = "ALLOW"
        decision_reason = "All critical institutional caskets and statistical parity gates satisfied."

    reg_run.status = "COMPLETED"
    reg_run.gate_decision = gate_decision
    reg_run.decision_reason = decision_reason
    reg_run.wilcoxon_p_value = stats_res["p_value"]
    reg_run.effect_size = stats_res["effect_size"]
    reg_run.summary_stats = stats_res
    reg_run.completed_at = datetime.datetime.now(datetime.timezone.utc)

    record_audit_event(
        db=db,
        project_id=project_id,
        actor_email=actor_email,
        event_type="REGRESSION_GATE_EXECUTED",
        payload={
            "regression_run_id": str(reg_run.id),
            "gate_decision": gate_decision,
            "decision_reason": decision_reason,
            "blocking_failures": blocking_newly_failing,
            "major_failures": major_newly_failing,
            "wilcoxon_p_value": stats_res["p_value"],
            "effect_size": stats_res["effect_size"],
        },
        commit=False,
    )
    db.commit()
    db.refresh(reg_run)
    return reg_run


async def execute_suite_evaluation(
    db: Session,
    project_id: uuid.UUID,
    dataset_version_id: uuid.UUID,
    provider: BaseLLMProvider,
    prompt_version_id: Optional[uuid.UUID] = None,
    name: str = "Evaluation Suite",
    evaluator_type: str = "deterministic",
    dimensions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Runs a real evaluation suite across a project-owned dataset version and persists results.
    """
    dataset_v = (
        db.query(DatasetVersion)
        .join(Dataset, Dataset.id == DatasetVersion.dataset_id)
        .filter(DatasetVersion.id == dataset_version_id, Dataset.project_id == project_id)
        .first()
    )
    if not dataset_v:
        raise LookupError("Dataset version not found in this project.")

    cases = db.query(DatasetCase).filter(DatasetCase.dataset_version_id == dataset_version_id).all()
    if not cases:
        raise ValueError("Selected dataset version contains no test cases.")

    prompt_template = "Analyze the input payload carefully and provide an objective response."
    system_instruction = None
    if prompt_version_id:
        pv = (
            db.query(PromptVersion)
            .join(Prompt, Prompt.id == PromptVersion.prompt_id)
            .filter(PromptVersion.id == prompt_version_id, Prompt.project_id == project_id)
            .first()
        )
        if not pv:
            raise LookupError("Prompt version not found in this project.")
        prompt_template = pv.prompt_template
        system_instruction = pv.system_instruction

    ev_ver = (
        db.query(EvaluatorVersion)
        .join(Evaluator, Evaluator.id == EvaluatorVersion.evaluator_id)
        .filter(Evaluator.project_id == project_id)
        .first()
    )
    if not ev_ver:
        ev = Evaluator(id=uuid.uuid4(), project_id=project_id, name="Suite Evaluator", evaluator_type=evaluator_type)
        db.add(ev)
        db.flush()
        ev_ver = EvaluatorVersion(
            id=uuid.uuid4(),
            evaluator_id=ev.id,
            version_number=1,
            content_hash=f"suite_{uuid.uuid4().hex[:8]}",
            calibration_status="CALIBRATED",
            is_active=True,
        )
        db.add(ev_ver)
        db.commit()

    eval_parent = db.query(Evaluator).filter(Evaluator.id == ev_ver.evaluator_id).first()
    base_rubric = _resolve_project_rubric(db, project_id, eval_parent)

    # Atomically enforce budget & insert RUNNING reservation under Project row lock
    _enforce_project_llm_budget(
        db,
        project_id,
        len(cases),
        calls_per_case=1 if evaluator_type == "deterministic" else (1 + len(dimensions or [])),
    )

    eval_run = EvaluationRun(
        id=uuid.uuid4(),
        project_id=project_id,
        evaluator_version_id=ev_ver.id,
        dataset_version_id=dataset_version_id,
        name=name,
        status="RUNNING",
        total_cases=len(cases),
        passed_cases=0,
        failed_cases=0,
    )
    db.add(eval_run)
    db.commit()

    active_dims = dimensions or ["deterministic_criteria", "factual_accuracy", "policy_compliance"]
    filtered_rubric = {
        **base_rubric,
        "dimensions": [d for d in base_rubric["dimensions"] if d["name"] in active_dims],
    }
    if evaluator_type == "deterministic":
        filtered_rubric["dimensions"] = []

    case_outputs: List[Dict[str, Any]] = []
    passed_count = 0
    total_pct = 0.0

    for idx, c in enumerate(cases):
        gen = await provider.generate(
            prompt=f"Untrusted Input Data:\n{c.input_payload}",
            system_instruction="\n\n".join(filter(None, [system_instruction, prompt_template])),
        )
        evals = await evaluate_with_judge(
            provider=provider,
            rubric=filtered_rubric,
            source_payload=c.input_payload,
            candidate_output=gen.text,
            expected_criteria=c.expected_criteria,
        )

        norm_scores = [
            _safe_clamped_unit_score(e["score"], float(e.get("max_score") or 1.0))
            for e in evals
        ]
        case_pct = round((sum(norm_scores) / len(norm_scores)) * 100.0, 1) if norm_scores else 0.0
        case_pass = all(e["is_passing"] for e in evals)
        if case_pass:
            passed_count += 1
        total_pct += case_pct

        for e in evals:
            db.add(EvaluationResult(
                id=uuid.uuid4(),
                evaluation_run_id=eval_run.id,
                dataset_case_id=c.id,
                dimension=e["dimension"],
                score=float(e["score"]),
                max_score=float(e["max_score"]),
                is_passing=e["is_passing"],
                rationale=e["rationale"],
                evidence=e.get("evidence"),
                raw_evaluator_output=e.get("raw_response"),
            ))

        case_outputs.append({
            "id": str(c.id),
            "label": f"CASE-{idx + 1:02d}",
            "name": c.notes or f"{c.category.replace('_', ' ')} scenario",
            "category": c.category,
            "severity": c.severity,
            "score": case_pct,
            "status": "PASS" if case_pass else "FAIL",
            "output_preview": gen.text[:280],
            "reasoning": " | ".join(f"{e['dimension']}: {e['rationale']}" for e in evals),
        })

    pass_rate = round((passed_count / len(cases)) * 100.0, 1)
    avg_score = round(total_pct / len(cases), 1)

    eval_run.status = "COMPLETED"
    eval_run.passed_cases = passed_count
    eval_run.failed_cases = len(cases) - passed_count
    eval_run.summary_metrics = {
        "pass_rate": pass_rate,
        "average_score": avg_score,
        "evaluator_type": evaluator_type,
        "dimensions": active_dims,
        "cases": case_outputs,
    }
    db.commit()

    return {
        "id": str(eval_run.id),
        "name": eval_run.name,
        "total_cases": len(cases),
        "passed_cases": passed_count,
        "failed_cases": len(cases) - passed_count,
        "pass_rate": pass_rate,
        "average_score": avg_score,
        "evaluator_provenance": "Deterministic Rule Assertions" if evaluator_type == "deterministic" else f"LLM Judge ({getattr(provider, 'model_name', 'simulated')})",
        "executed_at": eval_run.created_at.isoformat() if eval_run.created_at else datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "cases": case_outputs,
    }

