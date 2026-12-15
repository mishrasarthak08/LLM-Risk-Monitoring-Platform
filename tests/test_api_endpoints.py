"""
VERITAS AI — Test Suite: FastAPI REST Endpoints
Tests health/readiness checks, fail-closed unauthenticated rejections, authenticated project operations,
trace ingestion, prompt versioning, evaluation suites, drift, reports, and audit verification.
"""
import uuid
import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.database import SessionLocal
from backend.app.core.rate_limit import reset_rate_limits
from backend.app.core.security import create_access_token, get_password_hash
from backend.app.models import (
    AuditEvent,
    Dataset,
    DatasetCase,
    DatasetVersion,
    EvaluationResult,
    EvaluationRun,
    Membership,
    Organization,
    Project,
    Prompt,
    PromptVersion,
    User,
)

client = TestClient(app)


@pytest.fixture(scope="module")
def owner_headers():
    reset_rate_limits()
    db = SessionLocal()
    created_ephemeral = False
    ephemeral_org_id = None
    ephemeral_user_id = None
    ephemeral_proj_id = None

    try:
        proj = db.query(Project).filter(Project.slug == "credit-memo-underwriting").first()
        user = None
        if proj:
            mem = (
                db.query(Membership)
                .filter(
                    Membership.organization_id == proj.organization_id,
                    Membership.role.in_(("OWNER", "ADMIN")),
                )
                .first()
            )
            if mem:
                user = db.query(User).filter(User.id == mem.user_id, User.is_active == True).first()

        if not proj or not user:
            created_ephemeral = True
            org = Organization(
                id=uuid.uuid4(),
                name="Pytest Smoke Org",
                slug=f"pytest-smoke-org-{uuid.uuid4().hex[:6]}",
            )
            user = User(
                id=uuid.uuid4(),
                email=f"pytest_owner_{uuid.uuid4().hex[:6]}@example.com",
                hashed_password=get_password_hash("StrongPytestPass2026!"),
                full_name="Pytest Owner",
                is_active=True,
            )
            db.add_all([org, user])
            db.flush()
            db.add(Membership(id=uuid.uuid4(), organization_id=org.id, user_id=user.id, role="OWNER"))
            proj = Project(
                id=uuid.uuid4(),
                organization_id=org.id,
                name="Pytest Smoke Project",
                slug=f"pytest-smoke-{uuid.uuid4().hex[:6]}",
            )
            db.add(proj)
            db.flush()
            ds = Dataset(
                id=uuid.uuid4(),
                project_id=proj.id,
                name="Smoke Dataset",
                slug=f"smoke-ds-{uuid.uuid4().hex[:6]}",
            )
            db.add(ds)
            db.flush()
            dsv = DatasetVersion(
                id=uuid.uuid4(),
                dataset_id=ds.id,
                version_number=1,
                version_label="v1",
                content_hash="0" * 64,
                case_count=1,
                change_summary="Initial smoke case",
                approved_by=user.email,
                is_active=True,
            )
            db.add(dsv)
            db.flush()
            db.add(
                DatasetCase(
                    id=uuid.uuid4(),
                    dataset_version_id=dsv.id,
                    case_hash="a" * 64,
                    category="smoke",
                    severity="major",
                    input_payload={"query": "Refund policy?"},
                    expected_output="30 days refund",
                    expected_criteria={"must_mention": ["refund"]},
                    source="pytest",
                )
            )
            db.commit()
            ephemeral_org_id = org.id
            ephemeral_user_id = user.id
            ephemeral_proj_id = proj.id

        token = create_access_token({"sub": str(user.id), "email": user.email})
        headers = {
            "Authorization": f"Bearer {token}",
            "X-Project-ID": str(proj.id),
        }
        yield headers
    finally:
        if created_ephemeral:
            if ephemeral_proj_id:
                db.query(AuditEvent).filter(AuditEvent.project_id == ephemeral_proj_id).delete(synchronize_session=False)
                db.query(Project).filter(Project.id == ephemeral_proj_id).delete(synchronize_session=False)
            if ephemeral_user_id:
                db.query(Membership).filter(Membership.user_id == ephemeral_user_id).delete(synchronize_session=False)
                db.query(User).filter(User.id == ephemeral_user_id).delete(synchronize_session=False)
            if ephemeral_org_id:
                db.query(Organization).filter(Organization.id == ephemeral_org_id).delete(synchronize_session=False)
            db.commit()
        db.close()
        reset_rate_limits()


def test_health_and_readiness_endpoints():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}

    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json() == {"status": "ready"}


def test_unauthenticated_endpoints_fail_closed():
    assert client.get("/api/v1/projects").status_code == 401
    assert client.get("/api/v1/traces").status_code == 401
    assert client.get("/api/v1/audit/verify").status_code == 401


def test_projects_list_and_create(owner_headers):
    # 1. List projects
    res = client.get("/api/v1/projects", headers=owner_headers)
    assert res.status_code == 200
    projects = res.json()
    assert len(projects) >= 1

    # 2. Create project
    slug = f"test-project-{uuid.uuid4().hex[:6]}"
    created_id = None
    try:
        create_res = client.post(
            "/api/v1/projects",
            headers=owner_headers,
            json={
                "name": "Integration Test Project",
                "slug": slug,
                "description": "Created during pytest execution",
            },
        )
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


def test_trace_ingestion_and_retrieval(owner_headers):
    payload = {
        "feature_name": "credit_memo_v1",
        "input_payload": {"revenue": 500000, "debt_service": 80000, "ssn": "123-45-6789"},
        "output_text": "Approved underwriting credit memorandum for review.",
        "input_tokens": 150,
        "output_tokens": 90,
        "latency_ms": 750,
        "status": "SUCCESS",
    }

    # Ingest trace
    res = client.post("/api/v1/traces/ingest", headers=owner_headers, json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["feature_name"] == "credit_memo_v1"
    assert data["cost_usd"] > 0
    # SSN must be redacted by redactor
    assert data["input_payload"]["ssn"] == "[REDACTED_SSN]"

    # Retrieve trace by ID
    trace_id = data["id"]
    get_res = client.get(f"/api/v1/traces/{trace_id}", headers=owner_headers)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == trace_id


def test_audit_verification_endpoint(owner_headers):
    res = client.get("/api/v1/audit/verify", headers=owner_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["is_valid"] is True
    assert "Cryptographic integrity verified" in data["message"]


def test_governance_report_generation(owner_headers):
    res = client.get("/api/v1/reports/governance-package", headers=owner_headers)
    assert res.status_code == 200
    dossier = res.json()
    assert "metadata" in dossier
    assert "audit_chain_verification" in dossier
    assert dossier["audit_chain_verification"]["is_valid"] is True
    assert "prompt_inventory" in dossier
    assert "dataset_inventory" in dossier
    assert "regression_testing_evidence" in dossier
    assert "continuous_drift_evidence" in dossier


def test_regressions_csv_export(owner_headers):
    res = client.get("/api/v1/reports/regressions-csv", headers=owner_headers)
    assert res.status_code == 200
    assert res.headers["content-type"] == "text/csv; charset=utf-8"
    assert "run_id,created_at" in res.text


def test_prompt_version_publish_and_diff(owner_headers):
    slug = f"tmp-prompt-{uuid.uuid4().hex[:6]}"
    prompt_res = client.post(
        "/api/v1/prompts",
        headers=owner_headers,
        json={
            "name": "Tmp Test Prompt",
            "slug": slug,
            "description": "Temporary prompt for publish and diff check",
        },
    )
    assert prompt_res.status_code == 200
    prompt_id = prompt_res.json()["id"]

    try:
        v1 = client.post(
            f"/api/v1/prompts/{prompt_id}/versions",
            headers=owner_headers,
            json={
                "prompt_template": "Line one\nLine two",
                "version_label": "v1",
                "publish": True,
            },
        )
        assert v1.status_code == 200
        v1_id = v1.json()["id"]
        assert v1.json()["is_published"] is True

        v2 = client.post(
            f"/api/v1/prompts/{prompt_id}/versions",
            headers=owner_headers,
            json={
                "prompt_template": "Line one\nLine two updated",
                "version_label": "v2",
                "publish": False,
            },
        )
        assert v2.status_code == 200
        v2_id = v2.json()["id"]
        assert v2.json()["is_published"] is False

        # Diff should separate lines cleanly
        diff_res = client.post(
            "/api/v1/prompts/diff",
            headers=owner_headers,
            json={
                "version_a_id": v1_id,
                "version_b_id": v2_id,
            },
        )
        assert diff_res.status_code == 200
        diff_text = diff_res.json()["diff_text"]
        assert "-Line two\n" in diff_text
        assert "+Line two updated" in diff_text

        # Publish v2
        pub_res = client.post(
            f"/api/v1/prompts/{prompt_id}/versions/{v2_id}/publish",
            headers=owner_headers,
        )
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


def test_suite_evaluation_endpoint(owner_headers):
    ds_res = client.get("/api/v1/datasets", headers=owner_headers)
    assert ds_res.status_code == 200
    datasets = ds_res.json()
    assert len(datasets) >= 1
    versions = datasets[0].get("versions") or []
    assert len(versions) >= 1
    dataset_version_id = versions[0]["id"]

    eval_res = client.post(
        "/api/v1/regressions/evaluate-suite",
        headers=owner_headers,
        json={
            "dataset_version_id": dataset_version_id,
            "name": "Pytest Suite Eval",
            "evaluator_type": "deterministic",
            "dimensions": ["deterministic_criteria"],
        },
    )
    assert eval_res.status_code == 200
    data = eval_res.json()
    run_id = data["id"]
    try:
        assert data["total_cases"] >= 1
        assert "pass_rate" in data
        assert isinstance(data["cases"], list)

        list_res = client.get("/api/v1/regressions/evaluations", headers=owner_headers)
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
