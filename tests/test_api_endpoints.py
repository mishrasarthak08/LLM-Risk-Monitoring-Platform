"""
VERITAS AI — Test Suite: FastAPI REST Endpoints
Tests health check, project endpoints, trace ingestion, prompt versioning, regression, drift, and audit verification.
"""
import uuid
import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.database import SessionLocal
from backend.app.models import AuditEvent, EvaluationResult, EvaluationRun, Project, Prompt, PromptVersion

client = TestClient(app)


def test_health_check_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "HEALTHY"
    assert data["platform"] == "VERITAS AI"


def test_projects_list_and_create():
    # 1. List projects
    res = client.get("/api/v1/projects")
    assert res.status_code == 200
    projects = res.json()
    assert len(projects) >= 1

    # 2. Create project
    slug = f"test-project-{uuid.uuid4().hex[:6]}"
    created_id = None
    try:
        create_res = client.post("/api/v1/projects", json={
            "name": "Integration Test Project",
            "slug": slug,
            "description": "Created during pytest execution"
        })
        assert create_res.status_code == 200
        proj_data = create_res.json()
        assert proj_data["slug"] == slug
        created_id = proj_data["id"]
    finally:
        if created_id:
            db = SessionLocal()
            try:
                pid = uuid.UUID(created_id)
                db.query(AuditEvent).filter(AuditEvent.project_id == pid).delete(synchronize_session=False)
                db.query(Project).filter(Project.id == pid).delete(synchronize_session=False)
                db.commit()
            finally:
                db.close()


def test_trace_ingestion_and_retrieval():
    payload = {
        "feature_name": "credit_memo_v1",
        "input_payload": {"revenue": 500000, "debt_service": 80000, "ssn": "123-45-6789"},
        "output_text": "Approved underwriting credit memorandum for review.",
        "input_tokens": 150,
        "output_tokens": 90,
        "latency_ms": 750,
        "status": "SUCCESS"
    }

    # Ingest trace
    res = client.post("/api/v1/traces/ingest", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["feature_name"] == "credit_memo_v1"
    assert data["cost_usd"] > 0
    # SSN must be redacted by redactor
    assert data["input_payload"]["ssn"] == "[REDACTED_SSN]"

    # Retrieve trace by ID
    trace_id = data["id"]
    get_res = client.get(f"/api/v1/traces/{trace_id}")
    assert get_res.status_code == 200
    assert get_res.json()["id"] == trace_id


def test_audit_verification_endpoint():
    res = client.get("/api/v1/audit/verify")
    assert res.status_code == 200
    data = res.json()
    assert data["is_valid"] is True
    assert "Cryptographic integrity verified" in data["message"]


def test_governance_report_generation():
    res = client.get("/api/v1/reports/governance-package")
    assert res.status_code == 200
    dossier = res.json()
    assert "metadata" in dossier
    assert "audit_chain_verification" in dossier
    assert dossier["audit_chain_verification"]["is_valid"] is True
    assert "prompt_inventory" in dossier
    assert "dataset_inventory" in dossier
    assert "regression_testing_evidence" in dossier
    assert "continuous_drift_evidence" in dossier


def test_regressions_csv_export():
    res = client.get("/api/v1/reports/regressions-csv")
    assert res.status_code == 200
    assert res.headers["content-type"] == "text/csv; charset=utf-8"
    assert "run_id,created_at" in res.text


def test_prompt_version_publish_and_diff():
    slug = f"tmp-prompt-{uuid.uuid4().hex[:6]}"
    prompt_res = client.post("/api/v1/prompts", json={
        "name": "Tmp Test Prompt",
        "slug": slug,
        "description": "Temporary prompt for publish and diff check",
    })
    assert prompt_res.status_code == 200
    prompt_id = prompt_res.json()["id"]

    try:
        v1 = client.post(f"/api/v1/prompts/{prompt_id}/versions", json={
            "prompt_template": "Line one\nLine two",
            "version_label": "v1",
            "publish": True,
        })
        assert v1.status_code == 200
        v1_id = v1.json()["id"]
        assert v1.json()["is_published"] is True

        v2 = client.post(f"/api/v1/prompts/{prompt_id}/versions", json={
            "prompt_template": "Line one\nLine two updated",
            "version_label": "v2",
            "publish": False,
        })
        assert v2.status_code == 200
        v2_id = v2.json()["id"]
        assert v2.json()["is_published"] is False

        # Diff should separate lines cleanly
        diff_res = client.post("/api/v1/prompts/diff", json={
            "version_a_id": v1_id,
            "version_b_id": v2_id,
        })
        assert diff_res.status_code == 200
        diff_text = diff_res.json()["diff_text"]
        assert "-Line two\n" in diff_text
        assert "+Line two updated" in diff_text

        # Publish v2
        pub_res = client.post(f"/api/v1/prompts/{prompt_id}/versions/{v2_id}/publish")
        assert pub_res.status_code == 200
        assert pub_res.json()["is_published"] is True
    finally:
        db = SessionLocal()
        try:
            pid = uuid.UUID(prompt_id)
            db.query(PromptVersion).filter(PromptVersion.prompt_id == pid).delete(synchronize_session=False)
            db.query(Prompt).filter(Prompt.id == pid).delete(synchronize_session=False)
            db.commit()
        finally:
            db.close()


def test_suite_evaluation_endpoint():
    ds_res = client.get("/api/v1/datasets")
    assert ds_res.status_code == 200
    datasets = ds_res.json()
    assert len(datasets) >= 1
    versions = datasets[0].get("versions") or []
    assert len(versions) >= 1
    dataset_version_id = versions[0]["id"]

    eval_res = client.post("/api/v1/regressions/evaluate-suite", json={
        "dataset_version_id": dataset_version_id,
        "name": "Pytest Suite Eval",
        "evaluator_type": "deterministic",
        "dimensions": ["deterministic_criteria"],
    })
    assert eval_res.status_code == 200
    data = eval_res.json()
    run_id = data["id"]
    try:
        assert data["total_cases"] >= 1
        assert "pass_rate" in data
        assert isinstance(data["cases"], list)

        list_res = client.get("/api/v1/regressions/evaluations")
        assert list_res.status_code == 200
        assert any(r["id"] == run_id for r in list_res.json())
    finally:
        db = SessionLocal()
        try:
            rid = uuid.UUID(run_id)
            db.query(EvaluationResult).filter(EvaluationResult.evaluation_run_id == rid).delete(synchronize_session=False)
            db.query(EvaluationRun).filter(EvaluationRun.id == rid).delete(synchronize_session=False)
            db.commit()
        finally:
            db.close()

