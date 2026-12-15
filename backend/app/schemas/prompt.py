"""
VERITAS AI — Prompt Schemas
"""
import uuid
import datetime
from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field, ConfigDict


class PromptCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=120)
    slug: str = Field(..., min_length=1, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    description: Optional[str] = Field(default=None, max_length=1000)


class PromptVersionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prompt_template: str = Field(..., min_length=1, max_length=50000)
    template_variables: Optional[Dict[str, Any]] = None
    system_instruction: Optional[str] = Field(default=None, max_length=20000)
    change_summary: str = Field(default="Updated prompt", max_length=500)
    version_label: Optional[str] = Field(default=None, max_length=50)
    publish: bool = False


class PromptVersionOut(BaseModel):
    id: uuid.UUID
    prompt_id: uuid.UUID
    version_number: int
    version_label: str
    content_hash: str
    prompt_template: str
    template_variables: Optional[Dict[str, Any]]
    system_instruction: Optional[str]
    change_summary: Optional[str]
    author_email: str
    is_published: bool
    created_at: datetime.datetime

    model_config = ConfigDict(from_attributes=True)


class PromptOut(BaseModel):
    id: uuid.UUID
    project_id: uuid.UUID
    name: str
    slug: str
    description: Optional[str]
    active_version_id: Optional[uuid.UUID]
    created_at: datetime.datetime
    versions: Optional[List[PromptVersionOut]] = None

    model_config = ConfigDict(from_attributes=True)


class DiffRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version_a_id: uuid.UUID
    version_b_id: uuid.UUID


class DiffOut(BaseModel):
    version_a: Dict[str, Any]
    version_b: Dict[str, Any]
    diff_text: str

