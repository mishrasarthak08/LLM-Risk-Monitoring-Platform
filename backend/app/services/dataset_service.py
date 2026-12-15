"""
VERITAS AI — Benchmark Dataset Management Service
Enforces strict tenant ownership, JSONL validation, size limits, and atomic commits.
"""
import uuid
import json
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.models.dataset import Dataset, DatasetVersion, DatasetCase
from backend.app.core.security import compute_sha256
from backend.app.core.redactor import sanitize_payload
from backend.app.services.audit_service import record_audit_event

MAX_JSONL_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_JSONL_CASES = 5000
ALLOWED_CASE_SEVERITIES = frozenset({"blocking", "major", "minor"})


def create_or_get_dataset(
    db: Session,
    project_id: uuid.UUID,
    name: str,
    slug: str,
    description: Optional[str] = None,
) -> Dataset:
    dataset = (
        db.query(Dataset)
        .filter(Dataset.project_id == project_id, Dataset.slug == slug)
        .first()
    )
    if not dataset:
        dataset = Dataset(
            id=uuid.uuid4(),
            project_id=project_id,
            name=name,
            slug=slug,
            description=description,
        )
        db.add(dataset)
        db.commit()
        db.refresh(dataset)
    return dataset


def import_dataset_version_from_jsonl(
    db: Session,
    project_id: uuid.UUID,
    dataset_id: uuid.UUID,
    jsonl_content: str,
    author_email: str,
    change_summary: str = "Imported dataset cases",
    version_label: Optional[str] = None,
) -> DatasetVersion:
    """
    Validates ownership and JSONL lines strictly before committing an immutable dataset version.
    """
    if len(jsonl_content.encode("utf-8")) > MAX_JSONL_BYTES:
        raise ValueError(f"JSONL payload exceeds maximum limit ({MAX_JSONL_BYTES} bytes).")

    ds_query = db.query(Dataset).filter(Dataset.id == dataset_id, Dataset.project_id == project_id)
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        ds_query = ds_query.with_for_update()
    dataset = ds_query.first()
    if not dataset:
        raise LookupError("Dataset not found.")

    parsed_cases: list[dict] = []
    for line_no, raw_line in enumerate(jsonl_content.splitlines(), start=1):
        line = raw_line.strip()
        if not line:
            continue
        if len(parsed_cases) >= MAX_JSONL_CASES:
            raise ValueError(f"JSONL exceeds maximum allowed case limit ({MAX_JSONL_CASES}).")
        try:
            case_data = json.loads(line)
        except json.JSONDecodeError as e:
            raise ValueError(f"Invalid JSON on line {line_no}: {e.msg}") from e
        if not isinstance(case_data, dict):
            raise ValueError(f"Line {line_no} must be a JSON object.")

        input_payload = case_data.get("input_payload", {})
        if not isinstance(input_payload, dict):
            raise ValueError(f"Line {line_no} 'input_payload' must be a JSON object.")

        severity = str(case_data.get("severity", "major"))
        if severity not in ALLOWED_CASE_SEVERITIES:
            raise ValueError(f"Line {line_no} invalid severity '{severity}'.")

        parsed_cases.append(case_data)

    if not parsed_cases:
        raise ValueError("JSONL payload contains no valid test cases.")

    latest = (
        db.query(DatasetVersion)
        .filter(DatasetVersion.dataset_id == dataset.id)
        .order_by(desc(DatasetVersion.version_number))
        .first()
    )

    next_version = (latest.version_number + 1) if latest else 1
    label = version_label or f"v{next_version:04d}"
    content_hash = compute_sha256(jsonl_content)

    version = DatasetVersion(
        id=uuid.uuid4(),
        dataset_id=dataset.id,
        version_number=next_version,
        version_label=label,
        content_hash=content_hash,
        case_count=len(parsed_cases),
        change_summary=change_summary,
        approved_by=author_email,
        is_active=True,
    )
    db.add(version)
    db.flush()

    for case_data in parsed_cases:
        case_hash = compute_sha256(case_data)
        case = DatasetCase(
            id=uuid.uuid4(),
            dataset_version_id=version.id,
            case_hash=case_hash,
            category=str(case_data.get("category", "edge_case"))[:100],
            severity=str(case_data.get("severity", "major")),
            input_payload=sanitize_payload(case_data.get("input_payload", {})),
            expected_output=sanitize_payload(case_data.get("expected_output")),
            expected_criteria=case_data.get("expected_criteria"),
            tags=case_data.get("tags", []),
            source=str(case_data.get("source", "benchmark_suite"))[:100],
            notes=sanitize_payload(case_data.get("notes")),
        )
        db.add(case)

    dataset.active_version_id = version.id
    record_audit_event(
        db=db,
        project_id=project_id,
        actor_email=author_email,
        event_type="DATASET_VERSION_APPROVED",
        payload={
            "dataset_id": str(dataset.id),
            "version_id": str(version.id),
            "version_number": next_version,
            "case_count": len(parsed_cases),
            "content_hash": content_hash,
        },
        commit=False,
    )
    db.commit()
    db.refresh(version)

    return version

