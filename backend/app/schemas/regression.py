"""
VERITAS AI — Regression and CI Schemas
"""
import urllib.parse
import uuid
import datetime
from typing import Optional, Dict, Any, List, Literal
from pydantic import BaseModel, Field, ConfigDict, field_validator


class RegressionRunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    baseline_prompt_version_id: uuid.UUID
    candidate_prompt_version_id: uuid.UUID
    dataset_version_id: uuid.UUID
    evaluator_version_id: Optional[uuid.UUID] = None
    trigger: Literal["github_pr", "manual", "scheduled", "ci"] = "github_pr"
    ci_run_url: Optional[str] = Field(default=None, max_length=500)

    @field_validator("ci_run_url")
    @classmethod
    def validate_ci_run_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip() == "":
            return None
        parsed = urllib.parse.urlparse(v.strip())
        if parsed.scheme != "https" or not parsed.netloc:
            raise ValueError("ci_run_url must be a valid https:// URL.")
        return v.strip()


class SuiteEvalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    dataset_version_id: uuid.UUID
    prompt_version_id: Optional[uuid.UUID] = None
    name: str = Field(default="Evaluation Suite", min_length=1, max_length=120)
    evaluator_type: Literal["deterministic", "llm_judge"] = "deterministic"
    dimensions: List[str] = Field(
        default_factory=lambda: ["deterministic_criteria", "factual_accuracy", "policy_compliance"],
        max_length=10,
    )


class RegressionCaseResultOut(BaseModel):
    id: uuid.UUID
    dataset_case_id: uuid.UUID
    baseline_score: float
    candidate_score: float
    delta: float
    case_verdict: str

    model_config = ConfigDict(from_attributes=True)


class RegressionRunOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    trigger: str
    status: str
    gate_decision: str
    decision_reason: Optional[str]
    wilcoxon_p_value: Optional[float]
    effect_size: Optional[float]
    summary_stats: Optional[Dict[str, Any]]
    ci_run_url: Optional[str]
    created_at: datetime.datetime
    completed_at: Optional[datetime.datetime]
    case_results: Optional[List[RegressionCaseResultOut]] = None

    model_config = ConfigDict(from_attributes=True)

