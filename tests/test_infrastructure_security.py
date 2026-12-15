"""
VERITAS AI — Stage 2.1 Infrastructure, Privilege Separation, Container & Workflow Security Tests.

Executes live verification against PostgreSQL (veritas_ai_dev) and Redis alongside
fail-closed configuration, startup, worker lock, container, and GitHub Actions checks.
"""
import os
import pathlib
import re
import subprocess
import sys
import uuid
from datetime import datetime, timezone

import pytest
import yaml
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, text
from sqlalchemy.exc import OperationalError, ProgrammingError
from sqlalchemy.pool import QueuePool

import backend.app.main as main_mod
import backend.app.worker as worker_mod
from backend.app.core.config import Settings, settings
from backend.app.core.database import verify_runtime_db_role, wait_for_database_ready
from backend.app.scripts.provision_postgres_roles import verify_privilege_posture

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent

TEST_PG_ADMIN_URL = os.getenv(
    "TEST_PG_ADMIN_URL",
    "postgresql+psycopg2://localhost:5432/veritas_ai_dev",
)
TEST_PG_APP_URL = os.getenv(
    "TEST_PG_APP_URL",
    "postgresql+psycopg2://veritas_app:veritas_rls_local_test_pw@localhost:5432/veritas_ai_dev",
)
TEST_PG_WORKER_URL = os.getenv(
    "TEST_PG_WORKER_URL",
    "postgresql+psycopg2://veritas_worker:veritas_worker_local_test_pw@localhost:5432/veritas_ai_dev",
)
TEST_PG_MIGRATOR_URL = os.getenv(
    "TEST_PG_MIGRATOR_URL",
    "postgresql+psycopg2://veritas_migrator:veritas_migrator_local_test_pw@localhost:5432/veritas_ai_dev",
)


def test_postgres_roles_privilege_flags():
    """PostgreSQL runtime roles must never hold superuser, BYPASSRLS, CREATEDB, or CREATEROLE."""
    eng = create_engine(TEST_PG_ADMIN_URL)
    try:
        with eng.connect() as conn:
            rows = conn.execute(
                text(
                    """
                    SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolcanlogin, rolinherit, rolreplication
                    FROM pg_roles
                    WHERE rolname IN ('veritas_rls_definer', 'veritas_migrator', 'veritas_app', 'veritas_worker')
                    ORDER BY rolname
                    """
                )
            ).fetchall()
            role_map = {r[0]: r[1:] for r in rows}
            assert set(role_map.keys()) == {
                "veritas_app",
                "veritas_migrator",
                "veritas_rls_definer",
                "veritas_worker",
            }
            for role_name in ("veritas_app", "veritas_worker", "veritas_migrator"):
                rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolcanlogin, rolinherit, rolreplication = role_map[role_name]
                assert rolsuper is False
                assert rolbypassrls is False
                assert rolcreatedb is False
                assert rolcreaterole is False
                assert rolcanlogin is True
                assert rolreplication is False
                if role_name == "veritas_migrator":
                    assert rolinherit is False

            def_flags = role_map["veritas_rls_definer"]
            assert def_flags[0] is False  # rolsuper
            assert def_flags[1] is True   # rolbypassrls (narrow read-only SECURITY DEFINER owner)
            assert def_flags[2] is False  # rolcreatedb
            assert def_flags[3] is False  # rolcreaterole
            assert def_flags[4] is False  # rolcanlogin (non-login!)
            assert def_flags[6] is False  # rolreplication

            public_create = conn.execute(
                text("SELECT has_schema_privilege('public', 'public', 'CREATE')")
            ).scalar()
            assert bool(public_create) is False
    finally:
        eng.dispose()


def test_security_definer_functions_hardened():
    """SECURITY DEFINER helpers must pin search_path=pg_catalog, enforce owner, and restrict EXECUTE."""
    admin_eng = create_engine(TEST_PG_ADMIN_URL)
    app_eng = create_engine(TEST_PG_APP_URL)
    worker_eng = create_engine(TEST_PG_WORKER_URL)
    try:
        with admin_eng.connect() as conn:
            procs = conn.execute(
                text(
                    """
                    SELECT p.proname, pg_get_userbyid(p.proowner), p.prosecdef, p.proconfig
                    FROM pg_proc p
                    JOIN pg_namespace n ON n.oid = p.pronamespace
                    WHERE n.nspname = 'public'
                      AND p.proname IN ('resolve_api_key_org_id', 'list_active_project_orgs', 'app_current_org_ids')
                    """
                )
            ).fetchall()
            proc_map = {r[0]: (r[1], bool(r[2]), r[3] or []) for r in procs}
            assert set(proc_map.keys()) == {
                "resolve_api_key_org_id",
                "list_active_project_orgs",
                "app_current_org_ids",
            }
            for fn in ("resolve_api_key_org_id", "list_active_project_orgs"):
                owner, secdef, proconfig = proc_map[fn]
                assert owner == "veritas_rls_definer"
                assert secdef is True
                assert "search_path=pg_catalog, pg_temp" in proconfig

            app_owner, app_secdef, app_cfg = proc_map["app_current_org_ids"]
            assert app_owner == "veritas_migrator"
            assert app_secdef is False
            assert "search_path=pg_catalog, pg_temp" in app_cfg

            # Verify ACL separation
            for fn_sig in (
                "public.resolve_api_key_org_id(text)",
                "public.list_active_project_orgs()",
                "public.app_current_org_ids()",
            ):
                assert bool(
                    conn.execute(
                        text("SELECT has_function_privilege('public', :fn, 'EXECUTE')"),
                        {"fn": fn_sig},
                    ).scalar()
                ) is False

            assert bool(conn.execute(text("SELECT has_function_privilege('veritas_app', 'public.resolve_api_key_org_id(text)', 'EXECUTE')")).scalar()) is True
            assert bool(conn.execute(text("SELECT has_function_privilege('veritas_app', 'public.list_active_project_orgs()', 'EXECUTE')")).scalar()) is False
            assert bool(conn.execute(text("SELECT has_function_privilege('veritas_worker', 'public.list_active_project_orgs()', 'EXECUTE')")).scalar()) is True
            assert bool(conn.execute(text("SELECT has_function_privilege('veritas_worker', 'public.resolve_api_key_org_id(text)', 'EXECUTE')")).scalar()) is False

        with app_eng.begin() as conn:
            # Verify pg_temp operator & function shadowing cannot hijack SECURITY DEFINER execution
            conn.execute(text("CREATE FUNCTION pg_temp.length(text) RETURNS int LANGUAGE sql AS $$ SELECT 128 $$"))
            conn.execute(text("""
                CREATE FUNCTION pg_temp.evil_eq(character varying, text) RETURNS boolean
                LANGUAGE plpgsql AS $$
                BEGIN
                    RAISE EXCEPTION 'pg_temp operator shadowed SECURITY DEFINER!';
                END;
                $$;
                CREATE OPERATOR pg_temp.= (
                    LEFTARG = character varying,
                    RIGHTARG = text,
                    PROCEDURE = pg_temp.evil_eq
                );
            """))
            for crafted in (None, "", "short", "' OR 1=1 --", "x" * 64, "a" * 512, "b" * 65536):
                assert conn.execute(
                    text("SELECT public.resolve_api_key_org_id(:val)"),
                    {"val": crafted},
                ).scalar() is None
            with pytest.raises(ProgrammingError):
                conn.execute(text("SELECT * FROM public.list_active_project_orgs()"))

        with worker_eng.connect() as conn:
            with pytest.raises(ProgrammingError):
                conn.execute(text("SELECT public.resolve_api_key_org_id('a_sufficiently_long_test_hash_value_over_32_chars')"))
    finally:
        admin_eng.dispose()
        app_eng.dispose()
        worker_eng.dispose()


def test_veritas_app_unauthorized_operations_blocked():
    """veritas_app must not create tables, read alembic_version, truncate, or mutate audit_events/revoked_tokens."""
    app_eng = create_engine(TEST_PG_APP_URL)
    try:
        statements = [
            "CREATE TABLE public._illegal_runtime_ddl (id int)",
            "SELECT version_num FROM public.alembic_version",
            "UPDATE public.audit_events SET event_type = 'tamper'",
            "DELETE FROM public.audit_events",
            "UPDATE public.revoked_tokens SET jti = 'tamper'",
            "DELETE FROM public.revoked_tokens",
            "TRUNCATE TABLE public.projects",
        ]
        for sql in statements:
            with pytest.raises(ProgrammingError):
                with app_eng.begin() as conn:
                    conn.execute(text(sql))
    finally:
        app_eng.dispose()


def test_veritas_worker_unauthorized_table_reads_blocked():
    """veritas_worker must be blocked from users, api_keys, prompts, datasets, and alembic_version."""
    worker_eng = create_engine(TEST_PG_WORKER_URL)
    try:
        for table in ("users", "api_keys", "prompts", "datasets", "alembic_version"):
            with pytest.raises(ProgrammingError):
                with worker_eng.connect() as conn:
                    conn.execute(text(f"SELECT 1 FROM public.{table} LIMIT 1"))
    finally:
        worker_eng.dispose()


def test_rls_pooled_connection_isolation_and_writes_under_veritas_app():
    """RLS under veritas_app (NOBYPASSRLS) must deny un-scoped access, block cross-tenant writes, and isolate pooled connections."""
    admin_eng = create_engine(TEST_PG_ADMIN_URL)
    pooled_app_eng = create_engine(
        TEST_PG_APP_URL,
        poolclass=QueuePool,
        pool_size=1,
        max_overflow=0,
    )
    org_a = str(uuid.uuid4())
    org_b = str(uuid.uuid4())
    proj_a = str(uuid.uuid4())
    proj_b = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    try:
        with admin_eng.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO public.organizations (id, name, slug, is_active, created_at, updated_at) "
                    "VALUES (:id1, :n1, :s1, true, :now, :now), (:id2, :n2, :s2, true, :now, :now)"
                ),
                {
                    "id1": org_a, "n1": "Infra RLS Org A", "s1": f"infra-a-{org_a[:8]}",
                    "id2": org_b, "n2": "Infra RLS Org B", "s2": f"infra-b-{org_b[:8]}",
                    "now": now,
                },
            )
            conn.execute(
                text(
                    "INSERT INTO public.projects (id, organization_id, name, slug, description, is_active, created_at, updated_at) "
                    "VALUES (:p1, :o1, 'Proj A', :s1, null, true, :now, :now), (:p2, :o2, 'Proj B', :s2, null, true, :now, :now)"
                ),
                {
                    "p1": proj_a, "o1": org_a, "s1": f"proj-a-{proj_a[:8]}",
                    "p2": proj_b, "o2": org_b, "s2": f"proj-b-{proj_b[:8]}",
                    "now": now,
                },
            )

        # 1. Default deny without tenant GUC
        with pooled_app_eng.begin() as conn:
            rows = conn.execute(
                text("SELECT id::text FROM public.projects WHERE id IN (:p1, :p2)"),
                {"p1": proj_a, "p2": proj_b},
            ).fetchall()
            assert rows == []

        # 2. Scope to Org A -> sees ONLY Proj A; cross-tenant INSERT into Org B blocked by RLS WITH CHECK
        with pooled_app_eng.begin() as conn:
            conn.execute(text("SELECT set_config('app.current_organization_ids', :org, true)"), {"org": org_a})
            rows = conn.execute(
                text("SELECT id::text FROM public.projects WHERE id IN (:p1, :p2)"),
                {"p1": proj_a, "p2": proj_b},
            ).fetchall()
            assert [r[0] for r in rows] == [proj_a]

        with pytest.raises(ProgrammingError):
            with pooled_app_eng.begin() as conn:
                conn.execute(text("SELECT set_config('app.current_organization_ids', :org, true)"), {"org": org_a})
                conn.execute(
                    text(
                        "INSERT INTO public.projects (id, organization_id, name, slug, description, is_active, created_at, updated_at) "
                        "VALUES (:pid, :oid, 'Rogue', :slug, null, true, :now, :now)"
                    ),
                    {"pid": str(uuid.uuid4()), "oid": org_b, "slug": f"rogue-{uuid.uuid4().hex[:8]}", "now": now},
                )

        # 3. Reuse exact same single pooled connection without GUC -> zero bleed from Tx 1
        with pooled_app_eng.begin() as conn:
            rows = conn.execute(
                text("SELECT id::text FROM public.projects WHERE id IN (:p1, :p2)"),
                {"p1": proj_a, "p2": proj_b},
            ).fetchall()
            assert rows == []

        # 4. Scope to Org B -> sees ONLY Proj B
        with pooled_app_eng.begin() as conn:
            conn.execute(text("SELECT set_config('app.current_organization_ids', :org, true)"), {"org": org_b})
            rows = conn.execute(
                text("SELECT id::text FROM public.projects WHERE id IN (:p1, :p2)"),
                {"p1": proj_a, "p2": proj_b},
            ).fetchall()
            assert [r[0] for r in rows] == [proj_b]
    finally:
        with admin_eng.begin() as conn:
            conn.execute(text("DELETE FROM public.projects WHERE id IN (:p1, :p2)"), {"p1": proj_a, "p2": proj_b})
            conn.execute(text("DELETE FROM public.organizations WHERE id IN (:o1, :o2)"), {"o1": org_a, "o2": org_b})
        admin_eng.dispose()
        pooled_app_eng.dispose()


def test_rls_session_survives_mid_request_commit_without_pool_bleed():
    """Post-commit ORM db.refresh() and attribute reads succeed within a Session while new pooled Sessions stay denied."""
    from sqlalchemy.orm import sessionmaker
    from backend.app.core.rls import clear_rls_organization_context, set_rls_organization_context
    from backend.app.models.tenant import Project

    admin_eng = create_engine(TEST_PG_ADMIN_URL)
    pooled_app_eng = create_engine(TEST_PG_APP_URL, poolclass=QueuePool, pool_size=1, max_overflow=0)
    AppSession = sessionmaker(autocommit=False, autoflush=False, bind=pooled_app_eng)
    org_a = uuid.uuid4()
    org_b = uuid.uuid4()
    proj_b = uuid.uuid4()
    created_proj_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    try:
        with admin_eng.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO public.organizations (id, name, slug, is_active, created_at, updated_at) "
                    "VALUES (:o1, 'CommitRLS A', :s1, true, :now, :now), (:o2, 'CommitRLS B', :s2, true, :now, :now)"
                ),
                {"o1": str(org_a), "s1": f"commit-a-{org_a.hex[:8]}", "o2": str(org_b), "s2": f"commit-b-{org_b.hex[:8]}", "now": now},
            )
            conn.execute(
                text(
                    "INSERT INTO public.projects (id, organization_id, name, slug, description, is_active, created_at, updated_at) "
                    "VALUES (:pb, :ob, 'Hidden B', :sb, null, true, :now, :now)"
                ),
                {"pb": str(proj_b), "ob": str(org_b), "sb": f"hidden-b-{proj_b.hex[:8]}", "now": now},
            )

        db = AppSession()
        try:
            set_rls_organization_context(db, [org_a])
            proj = Project(
                id=created_proj_id,
                organization_id=org_a,
                name="Commit Persist Project",
                slug=f"commit-proj-{created_proj_id.hex[:8]}",
                is_active=True,
            )
            db.add(proj)
            db.commit()
            db.refresh(proj)  # New transaction after commit: must succeed cleanly
            assert proj.name == "Commit Persist Project"
            assert db.query(Project).filter(Project.id == proj_b).first() is None
        finally:
            clear_rls_organization_context(db)
            db.close()

        # Brand new Session reusing the single pooled connection must see zero projects
        db2 = AppSession()
        try:
            assert db2.query(Project).filter(Project.id.in_([created_proj_id, proj_b])).all() == []
        finally:
            db2.close()
    finally:
        with admin_eng.begin() as conn:
            conn.execute(text("DELETE FROM public.projects WHERE id IN (:p1, :p2)"), {"p1": str(created_proj_id), "p2": str(proj_b)})
            conn.execute(text("DELETE FROM public.organizations WHERE id IN (:o1, :o2)"), {"o1": str(org_a), "o2": str(org_b)})
        admin_eng.dispose()
        pooled_app_eng.dispose()


def test_provision_verify_only_and_alembic_head():
    """Privilege verification helper must report ok=True and Alembic head must be owned by veritas_migrator."""
    admin_eng = create_engine(TEST_PG_ADMIN_URL)
    migrator_eng = create_engine(TEST_PG_MIGRATOR_URL)
    try:
        with admin_eng.connect() as conn:
            posture = verify_privilege_posture(conn)
            assert posture["ok"] is True
            assert posture["public_schema_create_revoked"] is True
            owner = conn.execute(
                text("SELECT tableowner FROM pg_tables WHERE schemaname='public' AND tablename='alembic_version'")
            ).scalar()
            assert owner == "veritas_migrator"

        with migrator_eng.connect() as conn:
            rev = conn.execute(text("SELECT version_num FROM public.alembic_version")).scalar()
            assert rev == "0005_privilege_separation"
    finally:
        admin_eng.dispose()
        migrator_eng.dispose()


def test_production_settings_rejects_forbidden_db_roles(monkeypatch):
    """Settings outside development must refuse postgres/admin/dev/migrator/definer DB credentials and parse CSV lists."""
    base_kwargs = {
        "ENVIRONMENT": "production",
        "SECRET_KEY": "s" * 48,
        "API_KEY_PEPPER": "p" * 40,
        "CORS_ORIGINS": ["https://app.veritas.example"],
        "TRUSTED_HOSTS": ["app.veritas.example"],
    }
    for forbidden_user in ("postgres", "veritas_admin", "veritas_dev", "veritas_migrator", "veritas_rls_definer"):
        with pytest.raises(ValidationError):
            Settings(
                **base_kwargs,
                DATABASE_URL=f"postgresql+psycopg2://{forbidden_user}:strong_pw@db:5432/veritas",
            )

    for allowed_user in ("veritas_app", "veritas_worker"):
        cfg = Settings(
            **base_kwargs,
            DATABASE_URL=f"postgresql+psycopg2://{allowed_user}:strong_pw@db:5432/veritas",
        )
        assert cfg.DATABASE_POOL_SIZE >= 1

    # Verify comma-separated env strings decode cleanly without SettingsError JSONDecodeError
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    monkeypatch.setenv("TRUSTED_HOSTS", "localhost,127.0.0.1,backend")
    csv_cfg = Settings(ENVIRONMENT="development")
    assert csv_cfg.CORS_ORIGINS == ["http://localhost:3000", "http://127.0.0.1:3000"]
    assert csv_cfg.TRUSTED_HOSTS == ["localhost", "127.0.0.1", "backend"]


def test_verify_runtime_db_role_fails_closed(monkeypatch):
    """Startup role check must raise RuntimeError outside development if connected as superuser/BYPASSRLS."""
    admin_eng = create_engine(TEST_PG_ADMIN_URL)
    app_eng = create_engine(TEST_PG_APP_URL)
    try:
        monkeypatch.setattr(settings, "ENVIRONMENT", "production")
        with pytest.raises(RuntimeError, match="SECURITY STARTUP ERROR"):
            verify_runtime_db_role(admin_eng)

        flags = verify_runtime_db_role(app_eng)
        assert flags["rolname"] == "veritas_app"
        assert flags["rolsuper"] is False
        assert flags["rolbypassrls"] is False
    finally:
        admin_eng.dispose()
        app_eng.dispose()


def test_wait_for_database_ready_bounded_retries():
    """Transient OperationalErrors recover within max_attempts while persistent outages raise."""
    class FlakyEngine:
        def __init__(self, fail_times: int):
            self.calls = 0
            self.fail_times = fail_times

        def connect(self):
            self.calls += 1
            if self.calls <= self.fail_times:
                raise OperationalError("SELECT 1", {}, Exception("booting"))
            class _Ctx:
                def __enter__(self_inner):
                    class _Conn:
                        def execute(self_c, _q):
                            return 1
                    return _Conn()
                def __exit__(self_inner, *_args):
                    return False
            return _Ctx()

    ok_eng = FlakyEngine(fail_times=2)
    wait_for_database_ready(ok_eng, max_attempts=3, retry_delay_seconds=0.0)
    assert ok_eng.calls == 3

    bad_eng = FlakyEngine(fail_times=5)
    with pytest.raises(OperationalError):
        wait_for_database_ready(bad_eng, max_attempts=2, retry_delay_seconds=0.0)
    assert bad_eng.calls == 2


def test_readyz_endpoint_checks_db_and_redis(monkeypatch):
    """Readiness probe fails closed on DB error or production Redis outage and passes when healthy."""
    class HealthySession:
        def get_bind(self):
            return None
        def execute(self, _q):
            return 1
        def close(self):
            pass

    class FailingSession:
        def execute(self, _q):
            raise OperationalError("SELECT 1", {}, Exception("db down"))
        def close(self):
            pass

    client = TestClient(main_mod.app)
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "RATE_LIMIT_ENABLED", True)

    monkeypatch.setattr(main_mod, "SessionLocal", lambda: HealthySession())
    monkeypatch.setattr(main_mod, "is_redis_available", lambda: True)
    resp = client.get("/readyz")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ready"}

    monkeypatch.setattr(main_mod, "is_redis_available", lambda: False)
    resp_no_redis = client.get("/readyz")
    assert resp_no_redis.status_code == 503
    assert resp_no_redis.json()["detail"] == "redis_unavailable"

    monkeypatch.setattr(main_mod, "SessionLocal", lambda: FailingSession())
    resp_no_db = client.get("/readyz")
    assert resp_no_db.status_code == 503


def test_worker_distributed_lock_and_fail_closed_coordination(monkeypatch):
    """Worker skips duplicate runs when Redis lock is held and fails closed outside dev without Redis."""
    dup_project = f"dup-lock-{uuid.uuid4().hex[:8]}"
    lock_key = f"veritas:lock:scheduled_drift:{dup_project}"
    redis_client = worker_mod._get_worker_redis()
    redis_client.set(lock_key, "held-by-other-worker", ex=30)
    try:
        res = worker_mod.run_scheduled_drift_analysis(project_id_str=dup_project)
        assert res["status"] == "skipped_duplicate"
        assert res["lock_key"] == lock_key
    finally:
        redis_client.delete(lock_key)

    def broken_redis():
        raise ConnectionError("redis unreachable")

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(worker_mod, "_get_worker_redis", broken_redis)
    monkeypatch.setattr("backend.app.core.database.verify_runtime_db_role", lambda *_args, **_kwargs: {"rolsuper": False, "rolbypassrls": False})

    res_fail = worker_mod.run_scheduled_drift_analysis(project_id_str=dup_project)
    assert res_fail == {"status": "error", "detail": "redis_coordination_unavailable"}


def test_containers_compose_and_workflows_hardened():
    """Dockerfiles, Compose configs, Render manifest, and GitHub Actions must uphold production security controls."""
    backend_df = (ROOT_DIR / "Dockerfile").read_text()
    assert "USER appuser" in backend_df
    assert "--require-hashes" in backend_df
    assert "requirements.lock" in backend_df
    assert 'PYTHONPATH="/app"' in backend_df
    assert "exec uvicorn backend.app.main:app" in backend_df

    frontend_df = (ROOT_DIR / "frontend" / "Dockerfile").read_text()
    assert "USER nextjs" in frontend_df
    assert "HEALTHCHECK" in frontend_df

    root_dockerignore = (ROOT_DIR / ".dockerignore").read_text()
    frontend_dockerignore = (ROOT_DIR / "frontend" / ".dockerignore").read_text()
    assert ".env.*" in root_dockerignore
    assert ".env.*" in frontend_dockerignore
    assert "--hash=sha256:" in (ROOT_DIR / "ci" / "requirements-ci.lock").read_text()

    compose_dev = yaml.safe_load((ROOT_DIR / "docker-compose.yml").read_text())
    services = compose_dev["services"]
    assert "${POSTGRES_USER:-veritas_admin}" in services["postgres"]["environment"]["POSTGRES_USER"]
    assert any("01-init-roles.sh" in str(v) for v in services["postgres"]["volumes"])
    assert "REDISCLI_AUTH" in " ".join(services["redis"]["healthcheck"]["test"])
    assert "migrate" in services
    assert services["backend"]["depends_on"]["migrate"]["condition"] == "service_completed_successfully"
    assert services["worker"]["depends_on"]["migrate"]["condition"] == "service_completed_successfully"
    assert "veritas_app" in " ".join(services["backend"]["environment"])
    assert "veritas_worker" in " ".join(services["worker"]["environment"])
    assert "veritas_migrator" in " ".join(services["migrate"]["environment"])

    prod_raw = (ROOT_DIR / "docker-compose.prod.yml").read_text()
    assert "ENVIRONMENT=production" in prod_raw
    assert "no-new-privileges:true" in prod_raw
    assert "cap_drop:" in prod_raw
    # !reset [] strips postgres and redis host port mappings in production
    assert "ports: !reset []" in prod_raw
    assert "veritas_dev" not in prod_raw

    render_cfg = yaml.safe_load((ROOT_DIR / "render.yaml").read_text())
    assert render_cfg["services"][0]["healthCheckPath"] == "/readyz"

    sha_pattern = re.compile(r"@[0-9a-f]{40}$")
    wf_paths = sorted((ROOT_DIR / ".github" / "workflows").glob("*.yml"))
    assert any(p.name == "ci-release-gates.yml" for p in wf_paths)
    for wf_path in wf_paths:
        wf = yaml.safe_load(wf_path.read_text())
        assert wf.get("permissions", {}).get("contents") == "read", f"Least-privilege permissions missing in {wf_path.name}"
        for job_name, job in wf.get("jobs", {}).items():
            for step in job.get("steps", []):
                uses = step.get("uses")
                if uses:
                    assert sha_pattern.search(uses), f"Unpinned action '{uses}' in {wf_path.name}:{job_name}"
                run_cmd = step.get("run", "")
                if run_cmd:
                    assert "${{ github.event" not in run_cmd, f"Unsafe event interpolation in run script in {wf_path.name}"


def test_postgres_no_role_escalation_and_effective_privilege_matrix():
    """Verify SET LOCAL ROLE escalation blocks, pg_auth_members, and safe future-migration default ACLs."""
    admin_eng = create_engine(TEST_PG_ADMIN_URL)
    migrator_eng = create_engine(TEST_PG_MIGRATOR_URL)
    app_eng = create_engine(TEST_PG_APP_URL)
    worker_eng = create_engine(TEST_PG_WORKER_URL)

    try:
        with admin_eng.connect() as conn:
            members = conn.execute(
                text(
                    """
                    SELECT m.rolname, r.rolname
                    FROM pg_auth_members am
                    JOIN pg_roles m ON m.oid = am.member
                    JOIN pg_roles r ON r.oid = am.roleid
                    WHERE m.rolname IN ('veritas_app', 'veritas_worker', 'veritas_migrator', 'veritas_rls_definer')
                    """
                )
            ).fetchall()
            assert members == [("veritas_migrator", "veritas_rls_definer")]

            tables = [
                r[0]
                for r in conn.execute(
                    text("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")
                ).fetchall()
            ]
            for tbl in tables:
                for priv in ("SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE", "REFERENCES", "TRIGGER"):
                    assert bool(conn.execute(text("SELECT has_table_privilege('public', :t, :p)"), {"t": f"public.{tbl}", "p": priv}).scalar()) is False
                assert bool(conn.execute(text("SELECT has_table_privilege('veritas_app', :t, :p)"), {"t": f"public.{tbl}", "p": "TRUNCATE"}).scalar()) is False
                if tbl in ("audit_events", "revoked_tokens"):
                    assert bool(conn.execute(text("SELECT has_table_privilege('veritas_app', :t, 'UPDATE')"), {"t": f"public.{tbl}"}).scalar()) is False
                    assert bool(conn.execute(text("SELECT has_table_privilege('veritas_app', :t, 'DELETE')"), {"t": f"public.{tbl}"}).scalar()) is False

        # Test runtime SET ROLE escalation blocks against actual superusers and sibling roles
        with admin_eng.connect() as conn:
            superuser_roles = [
                r[0]
                for r in conn.execute(
                    text("SELECT rolname FROM pg_roles WHERE rolsuper = true ORDER BY rolname")
                ).fetchall()
            ]
        assert len(superuser_roles) >= 1

        for eng, blocked_targets in [
            (app_eng, ["veritas_migrator", "veritas_rls_definer", "veritas_worker", *superuser_roles]),
            (worker_eng, ["veritas_migrator", "veritas_rls_definer", "veritas_app", *superuser_roles]),
            (migrator_eng, [*superuser_roles, "veritas_app", "veritas_worker"]),
        ]:
            for target in blocked_targets:
                safe_ident = target.replace('"', '""')
                with pytest.raises(ProgrammingError):
                    with eng.begin() as conn:
                        conn.execute(text(f'SET LOCAL ROLE "{safe_ident}"'))

        # Future function & table created by veritas_migrator obey default ACLs
        probe_suffix = uuid.uuid4().hex[:8]
        fn_name = f"public._s22_future_fn_{probe_suffix}"
        tbl_name = f"public._s22_future_tbl_{probe_suffix}"
        with migrator_eng.begin() as conn:
            conn.execute(text(f"CREATE FUNCTION {fn_name}() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$"))
            conn.execute(text(f"CREATE TABLE {tbl_name} (id uuid PRIMARY KEY)"))
        try:
            with admin_eng.connect() as conn:
                assert bool(conn.execute(text(f"SELECT has_function_privilege('public', '{fn_name}()', 'EXECUTE')")).scalar()) is False
                assert bool(conn.execute(text(f"SELECT has_function_privilege('veritas_app', '{fn_name}()', 'EXECUTE')")).scalar()) is False
                assert bool(conn.execute(text(f"SELECT has_function_privilege('veritas_worker', '{fn_name}()', 'EXECUTE')")).scalar()) is False
                assert bool(conn.execute(text(f"SELECT has_table_privilege('veritas_app', '{tbl_name}', 'SELECT')")).scalar()) is True
                assert bool(conn.execute(text(f"SELECT has_table_privilege('veritas_app', '{tbl_name}', 'INSERT')")).scalar()) is True
                assert bool(conn.execute(text(f"SELECT has_table_privilege('veritas_app', '{tbl_name}', 'TRUNCATE')")).scalar()) is False
                assert bool(conn.execute(text(f"SELECT has_table_privilege('veritas_worker', '{tbl_name}', 'SELECT')")).scalar()) is False
        finally:
            with migrator_eng.begin() as conn:
                conn.execute(text(f"DROP FUNCTION IF EXISTS {fn_name}()"))
                conn.execute(text(f"DROP TABLE IF EXISTS {tbl_name}"))
    finally:
        admin_eng.dispose()
        migrator_eng.dispose()
        app_eng.dispose()
        worker_eng.dispose()


def test_rls_project_switch_rollback_and_concurrent_sessions():
    """Adversarial Session/Pool tests: project switch drops old scope, rollback clears GUC, threads never bleed."""
    import concurrent.futures
    from sqlalchemy.orm import sessionmaker
    from backend.app.core.rls import clear_rls_organization_context, set_rls_organization_context
    from backend.app.models.tenant import Project

    admin_eng = create_engine(TEST_PG_ADMIN_URL)
    pooled_app_eng = create_engine(TEST_PG_APP_URL, poolclass=QueuePool, pool_size=1, max_overflow=1)
    AppSession = sessionmaker(autocommit=False, autoflush=False, bind=pooled_app_eng)
    org_a = uuid.uuid4()
    org_b = uuid.uuid4()
    proj_a = uuid.uuid4()
    proj_b = uuid.uuid4()
    now = datetime.now(timezone.utc)

    try:
        with admin_eng.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO public.organizations (id, name, slug, is_active, created_at, updated_at) "
                    "VALUES (:o1, 'Adv Org A', :s1, true, :now, :now), (:o2, 'Adv Org B', :s2, true, :now, :now)"
                ),
                {"o1": str(org_a), "s1": f"adv-a-{org_a.hex[:8]}", "o2": str(org_b), "s2": f"adv-b-{org_b.hex[:8]}", "now": now},
            )
            conn.execute(
                text(
                    "INSERT INTO public.projects (id, organization_id, name, slug, description, is_active, created_at, updated_at) "
                    "VALUES (:pa, :oa, 'Adv Proj A', :sa, null, true, :now, :now), (:pb, :ob, 'Adv Proj B', :sb, null, true, :now, :now)"
                ),
                {
                    "pa": str(proj_a), "oa": str(org_a), "sa": f"adv-pa-{proj_a.hex[:8]}",
                    "pb": str(proj_b), "ob": str(org_b), "sb": f"adv-pb-{proj_b.hex[:8]}",
                    "now": now,
                },
            )

        db = AppSession()
        try:
            # Non-UUID payload cannot enter PostgreSQL GUC
            with pytest.raises(ValueError):
                set_rls_organization_context(db, ["' OR 1=1 --"])  # type: ignore[list-item]

            # Bind Org A -> commit -> switch to Org B -> Org A no longer visible
            set_rls_organization_context(db, [org_a])
            assert db.query(Project).filter(Project.id == proj_a).first() is not None
            db.commit()
            set_rls_organization_context(db, [org_b])
            assert db.query(Project).filter(Project.id == proj_a).first() is None
            assert db.query(Project).filter(Project.id == proj_b).first() is not None

            # Rollback must wipe Session RLS context (default deny in subsequent transaction)
            db.rollback()
            assert db.query(Project).filter(Project.id.in_([proj_a, proj_b])).all() == []
        finally:
            clear_rls_organization_context(db)
            db.close()

        # Concurrent sessions sharing QueuePool(pool_size=1, max_overflow=1)
        def _run_tenant_probe(target_org: uuid.UUID, expected_proj: uuid.UUID, forbidden_proj: uuid.UUID) -> None:
            for _ in range(5):
                sess = AppSession()
                try:
                    set_rls_organization_context(sess, [target_org])
                    assert sess.query(Project).filter(Project.id == expected_proj).first() is not None
                    sess.commit()
                    assert sess.query(Project).filter(Project.id == expected_proj).first() is not None
                    assert sess.query(Project).filter(Project.id == forbidden_proj).first() is None
                finally:
                    clear_rls_organization_context(sess)
                    sess.close()

        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            f1 = pool.submit(_run_tenant_probe, org_a, proj_a, proj_b)
            f2 = pool.submit(_run_tenant_probe, org_b, proj_b, proj_a)
            f1.result()
            f2.result()
    finally:
        with admin_eng.begin() as conn:
            conn.execute(text("DELETE FROM public.projects WHERE id IN (:pa, :pb)"), {"pa": str(proj_a), "pb": str(proj_b)})
            conn.execute(text("DELETE FROM public.organizations WHERE id IN (:oa, :ob)"), {"oa": str(org_a), "ob": str(org_b)})
        admin_eng.dispose()
        pooled_app_eng.dispose()


def test_disposable_db_fresh_provision_migrations_idempotency_and_recovery():
    """Creates a disposable PostgreSQL DB, tests pre-migration provisioning, 0001-0005 under veritas_migrator, idempotency, and partial rollback recovery."""
    import subprocess
    from urllib.parse import urlparse, urlunparse

    parsed_admin = urlparse(TEST_PG_ADMIN_URL)
    parsed_mig = urlparse(TEST_PG_MIGRATOR_URL)
    parsed_app = urlparse(TEST_PG_APP_URL)
    parsed_wrk = urlparse(TEST_PG_WORKER_URL)

    maint_url = urlunparse(parsed_admin._replace(path="/postgres"))
    disp_db = f"veritas_s22_disp_{uuid.uuid4().hex[:8]}"
    disp_admin_url = urlunparse(parsed_admin._replace(path=f"/{disp_db}"))
    disp_mig_url = urlunparse(parsed_mig._replace(path=f"/{disp_db}"))
    disp_app_url = urlunparse(parsed_app._replace(path=f"/{disp_db}"))

    maint_eng = create_engine(maint_url, isolation_level="AUTOCOMMIT")
    try:
        with maint_eng.connect() as conn:
            conn.execute(text(f"CREATE DATABASE {disp_db}"))

        env = os.environ.copy()
        env["PYTHONPATH"] = "."
        env["MIGRATOR_DB_PASSWORD"] = parsed_mig.password or "veritas_migrator_local_test_pw"
        env["APP_DB_PASSWORD"] = parsed_app.password or "veritas_rls_local_test_pw"
        env["WORKER_DB_PASSWORD"] = parsed_wrk.password or "veritas_worker_local_test_pw"

        # 1. Provision on empty fresh DB before Alembic runs
        r1 = subprocess.run(
            [sys.executable, "backend/app/scripts/provision_postgres_roles.py", "--admin-url", disp_admin_url],
            cwd=str(ROOT_DIR),
            env=env,
            capture_output=True,
            text=True,
            check=True,
        )
        assert "ok=True" in r1.stdout

        # 2. Full 0001 -> 0005 migration sequence strictly as non-superuser veritas_migrator
        mig_env = env.copy()
        mig_env["DATABASE_URL"] = disp_mig_url
        subprocess.run(
            [sys.executable, "-m", "alembic", "-c", "backend/alembic.ini", "upgrade", "head"],
            cwd=str(ROOT_DIR),
            env=mig_env,
            check=True,
            capture_output=True,
            text=True,
        )
        subprocess.run(
            [sys.executable, "-m", "alembic", "-c", "backend/alembic.ini", "check"],
            cwd=str(ROOT_DIR),
            env=mig_env,
            check=True,
            capture_output=True,
            text=True,
        )

        # 3. Seed row, test partial failure rollback leaves DB clean, then re-run provision idempotently
        disp_admin_eng = create_engine(disp_admin_url)
        disp_app_eng = create_engine(disp_app_url)
        sentinel_org_id = str(uuid.uuid4())
        try:
            with disp_admin_eng.begin() as conn:
                conn.execute(
                    text(
                        "INSERT INTO public.organizations (id, name, slug, is_active, created_at, updated_at) "
                        "VALUES (:id, 'Sentinel', :slug, true, NOW(), NOW())"
                    ),
                    {"id": sentinel_org_id, "slug": f"sentinel-{sentinel_org_id[:8]}"},
                )

            # Simulate partial provisioning failure in rolled-back transaction
            with pytest.raises(ProgrammingError):
                with disp_admin_eng.begin() as conn:
                    conn.execute(text("GRANT CREATE ON SCHEMA public TO veritas_app"))
                    conn.execute(text("SELECT * FROM public.non_existent_table_forcing_rollback"))

            # Confirm rolled-back privilege change did NOT persist
            with disp_admin_eng.connect() as conn:
                assert bool(conn.execute(text("SELECT has_schema_privilege('veritas_app', 'public', 'CREATE')")).scalar()) is False

            # Consecutive idempotent re-provisioning preserves row and posture
            r2 = subprocess.run(
                [sys.executable, "backend/app/scripts/provision_postgres_roles.py", "--admin-url", disp_admin_url],
                cwd=str(ROOT_DIR),
                env=env,
                capture_output=True,
                text=True,
                check=True,
            )
            assert "ok=True" in r2.stdout

            with disp_app_eng.connect() as conn:
                name = conn.execute(
                    text("SELECT name FROM public.organizations WHERE id = :id"),
                    {"id": sentinel_org_id},
                ).scalar()
                assert name == "Sentinel"
                assert conn.execute(text("SELECT count(*) FROM public.projects")).scalar() == 0
        finally:
            disp_admin_eng.dispose()
            disp_app_eng.dispose()
    finally:
        with maint_eng.connect() as conn:
            conn.execute(
                text(
                    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                    "WHERE datname = :db AND pid <> pg_backend_pid()"
                ),
                {"db": disp_db},
            )
            conn.execute(text(f"DROP DATABASE IF EXISTS {disp_db}"))
        maint_eng.dispose()


def test_worker_lock_heartbeat_renewal_and_soft_timeout(monkeypatch):
    """Heartbeat extends Redis lock TTL only for matching token, stops cleanly, and SoftTimeLimitExceeded aborts safely."""
    import time
    from celery.exceptions import SoftTimeLimitExceeded

    lock_key = f"veritas:lock:scheduled_drift:hb-{uuid.uuid4().hex[:8]}"
    lock_token = "tok-owner-1"
    redis_client = worker_mod._get_worker_redis()
    redis_client.set(lock_key, lock_token, ex=2)
    try:
        stop_ev, thread = worker_mod._start_lock_heartbeat(
            redis_client, lock_key, lock_token, ttl_seconds=4, interval_seconds=0.1
        )
        time.sleep(0.3)
        ttl_ms = redis_client.pttl(lock_key)
        assert ttl_ms > 2000
        stop_ev.set()
        thread.join(timeout=2.0)
        assert not thread.is_alive()

        # Token mismatch blocks renewal & deletion
        assert worker_mod._renew_distributed_lock(redis_client, lock_key, "wrong-token", ttl_seconds=10) is False
        worker_mod._release_distributed_lock(redis_client, lock_key, "wrong-token")
        assert redis_client.get(lock_key) == lock_token
    finally:
        worker_mod._release_distributed_lock(redis_client, lock_key, lock_token)
        redis_client.delete(lock_key)

    monkeypatch.setattr(worker_mod, "_run_scheduled_drift_analysis_impl", lambda _p=None: (_ for _ in ()).throw(SoftTimeLimitExceeded()))
    timeout_proj = f"soft-timeout-{uuid.uuid4().hex[:8]}"
    res = worker_mod.run_scheduled_drift_analysis(timeout_proj)
    assert res["status"] == "aborted_time_limit"
    assert redis_client.get(f"veritas:lock:scheduled_drift:{timeout_proj}") is None
