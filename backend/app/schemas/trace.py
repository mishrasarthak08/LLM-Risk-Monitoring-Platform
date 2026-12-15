"""
VERITAS AI — Trace and Span Schemas
"""
import uuid
import datetime
from typing import Optional, Dict, Any, List, Literal
from pydantic import BaseModel, Field, ConfigDict


class SpanIngest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    span_type: str = Field(default="llm_call", min_length=1, max_length=50)
    parent_span_id: Optional[uuid.UUID] = None
    input_data: Optional[Dict[str, Any]] = None
    output_data: Optional[Dict[str, Any]] = None
    latency_ms: int = Field(default=0, ge=0, le=3_600_000)
    tokens: int = Field(default=0, ge=0, le=10_000_000)
    error_message: Optional[str] = Field(default=None, max_length=5000)


class TraceIngestRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    feature_name: str = Field(..., min_length=1, max_length=100)
    input_payload: Dict[str, Any] = Field(default_factory=dict)
    output_text: Optional[str] = Field(default=None, max_length=200000)
    trace_type: Literal["production", "regression", "evaluation", "manual", "test"] = "production"
    prompt_version_id: Optional[uuid.UUID] = None
    model_config_id: Optional[uuid.UUID] = None
    model_name: str = Field(default="gemini-2.5-flash", min_length=1, max_length=100)
    input_tokens: int = Field(default=0, ge=0, le=10_000_000)
    output_tokens: int = Field(default=0, ge=0, le=10_000_000)
    latency_ms: int = Field(default=0, ge=0, le=3_600_000)
    status: Literal["SUCCESS", "ERROR", "REFUSAL"] = "SUCCESS"
    error_message: Optional[str] = Field(default=None, max_length=5000)
    metadata_json: Optional[Dict[str, Any]] = None
    spans: Optional[List[SpanIngest]] = Field(default=None, max_length=100)


class SpanOut(BaseModel):
    id: uuid.UUID
    parent_span_id: Optional[uuid.UUID]
    name: str
    span_type: str
    input_data: Optional[Dict[str, Any]]
    output_data: Optional[Dict[str, Any]]
    latency_ms: int
    tokens: int
    error_message: Optional[str]
    created_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class TraceOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    feature_name: str
    trace_type: str
    prompt_version_id: Optional[uuid.UUID]
    input_payload: Dict[str, Any]
    output_text: Optional[str]
    input_tokens: int
    output_tokens: int
    total_tokens: int
    cost_usd: float
    latency_ms: int
    status: str
    error_message: Optional[str]
    metadata_json: Optional[Dict[str, Any]]
    created_at: datetime.datetime
    spans: Optional[List[SpanOut]] = None

    model_config = ConfigDict(from_attributes=True)

