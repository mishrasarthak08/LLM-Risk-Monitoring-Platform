"""
VERITAS AI — PostgreSQL Privilege Separation, Hardened SECURITY DEFINER Helpers,
and Idempotent Permission Reconciliation.

Role architecture:
  - Bootstrap Admin (POSTGRES_USER / veritas_admin): Cluster init & provisioning only.
  - veritas_migrator (LOGIN, NOSUPERUSER, NOBYPASSRLS): Owns tables/sequences, runs Alembic.
  - veritas_rls_definer (NOLOGIN, NOSUPERUSER, BYPASSRLS): Sole owner of audited read-only
    SECURITY DEFINER lookup functions with SET search_path = pg_catalog.
  - veritas_app (LOGIN, NOSUPERUSER, NOBYPASSRLS): FastAPI runtime DML (no DDL, no alembic_version,
    append-only audit_events, no project enumeration function access).
  - veritas_worker (LOGIN, NOSUPERUSER, NOBYPASSRLS): Celery drift worker DML (strictly scoped
    tables + list_active_project_orgs() execution; no auth/secret/prompt table access).
"""
from sqlalchemy import text
from sqlalchemy.engine import Connection

MIGRATOR_ROLE = "veritas_migrator"
APP_ROLE = "veritas_app"
WORKER_ROLE = "veritas_worker"
RLS_DEFINER_ROLE = "veritas_rls_definer"

FORBIDDEN_RUNTIME_DB_ROLES = frozenset({
    "postgres",
    "veritas_admin",
    "veritas_dev",
    "veritas_migrator",
    "veritas_rls_definer",
})

HARDENED_DB_FUNCTIONS_SQL = """
DO $$
DECLARE
    v_owner name;
    v_is_super boolean := false;
    v_switched boolean := false;
    v_app_cur_owner name;
BEGIN
    SELECT rolsuper INTO v_is_super FROM pg_roles WHERE rolname = current_user;

    SELECT pg_get_userbyid(p.proowner) INTO v_app_cur_owner
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'app_current_org_ids';

    IF v_app_cur_owner IS NULL OR v_is_super OR v_app_cur_owner = current_user THEN
        EXECUTE $fn$
            CREATE OR REPLACE FUNCTION public.app_current_org_ids() RETURNS uuid[]
            LANGUAGE sql STABLE SET search_path = pg_catalog, pg_temp AS $body$
                SELECT COALESCE(
                    pg_catalog.string_to_array(
                        NULLIF(pg_catalog.current_setting('app.current_organization_ids', true), ''),
                        ','
                    )::uuid[],
                    ARRAY[]::uuid[]
                );
            $body$;
        $fn$;
    END IF;

    IF to_regclass('public.api_keys') IS NOT NULL
       AND to_regclass('public.projects') IS NOT NULL
       AND to_regclass('public.organizations') IS NOT NULL THEN
        SELECT pg_get_userbyid(p.proowner) INTO v_owner
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'resolve_api_key_org_id';

        IF NOT v_is_super
           AND v_owner = 'veritas_rls_definer'
           AND pg_has_role(current_user, 'veritas_rls_definer', 'MEMBER') THEN
            EXECUTE 'SET LOCAL ROLE veritas_rls_definer';
            v_switched := true;
        END IF;

        EXECUTE $fn$
            CREATE OR REPLACE FUNCTION public.resolve_api_key_org_id(p_hashed_key text) RETURNS uuid
            LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $body$
                SELECT p.organization_id
                FROM public.api_keys ak
                JOIN public.projects p ON p.id OPERATOR(pg_catalog.=) ak.project_id
                JOIN public.organizations o ON o.id OPERATOR(pg_catalog.=) p.organization_id
                WHERE p_hashed_key IS NOT NULL
                  AND pg_catalog.length(p_hashed_key) BETWEEN 32 AND 256
                  AND ak.hashed_key OPERATOR(pg_catalog.=) p_hashed_key
                  AND ak.is_active IS TRUE
                  AND p.is_active IS TRUE
                  AND o.is_active IS TRUE
                LIMIT 1;
            $body$;
        $fn$;

        IF v_switched THEN
            EXECUTE 'RESET ROLE';
            v_switched := false;
        END IF;
    END IF;

    IF to_regclass('public.projects') IS NOT NULL
       AND to_regclass('public.organizations') IS NOT NULL THEN
        SELECT pg_get_userbyid(p.proowner) INTO v_owner
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'list_active_project_orgs';

        IF NOT v_is_super
           AND v_owner = 'veritas_rls_definer'
           AND pg_has_role(current_user, 'veritas_rls_definer', 'MEMBER') THEN
            EXECUTE 'SET LOCAL ROLE veritas_rls_definer';
            v_switched := true;
        END IF;

        EXECUTE $fn$
            CREATE OR REPLACE FUNCTION public.list_active_project_orgs()
            RETURNS TABLE(project_id uuid, organization_id uuid)
            LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $body$
                SELECT p.id, p.organization_id
                FROM public.projects p
                JOIN public.organizations o ON o.id OPERATOR(pg_catalog.=) p.organization_id
                WHERE p.is_active IS TRUE
                  AND o.is_active IS TRUE
                ORDER BY p.created_at ASC;
            $body$;
        $fn$;

        IF v_switched THEN
            EXECUTE 'RESET ROLE';
        END IF;
    END IF;
END
$$;
"""


RECONCILE_PRIVILEGES_SQL = """
DO $$
DECLARE
    tbl text;
    seq text;
    v_is_super boolean := false;
    v_schema_owner name;
    v_switched boolean := false;
BEGIN
    SELECT rolsuper INTO v_is_super FROM pg_roles WHERE rolname = current_user;
    SELECT pg_get_userbyid(nspowner) INTO v_schema_owner FROM pg_namespace WHERE nspname = 'public';

    IF v_is_super OR v_schema_owner = current_user THEN
        REVOKE CREATE ON SCHEMA public FROM PUBLIC;
    END IF;

    IF v_is_super OR (
        SELECT pg_get_userbyid(p.proowner) = current_user
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'app_current_org_ids'
    ) THEN
        REVOKE ALL ON FUNCTION public.app_current_org_ids() FROM PUBLIC;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_rls_definer') THEN
        REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM veritas_rls_definer;
        REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM veritas_rls_definer;
        IF v_is_super OR v_schema_owner = current_user THEN
            GRANT USAGE, CREATE ON SCHEMA public TO veritas_rls_definer;
        END IF;
        IF to_regclass('public.api_keys') IS NOT NULL THEN
            GRANT SELECT ON TABLE public.api_keys TO veritas_rls_definer;
        END IF;
        IF to_regclass('public.projects') IS NOT NULL THEN
            GRANT SELECT ON TABLE public.projects TO veritas_rls_definer;
        END IF;
        IF to_regclass('public.organizations') IS NOT NULL THEN
            GRANT SELECT ON TABLE public.organizations TO veritas_rls_definer;
        END IF;
        IF EXISTS (
            SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname = 'resolve_api_key_org_id'
        ) AND (
            v_is_super OR (
                pg_has_role(current_user, 'veritas_rls_definer', 'MEMBER')
                AND (
                    SELECT pg_get_userbyid(p.proowner) = current_user
                    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                    WHERE n.nspname = 'public' AND p.proname = 'resolve_api_key_org_id'
                )
            )
        ) THEN
            ALTER FUNCTION public.resolve_api_key_org_id(text) OWNER TO veritas_rls_definer;
        END IF;
        IF EXISTS (
            SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname = 'list_active_project_orgs'
        ) AND (
            v_is_super OR (
                pg_has_role(current_user, 'veritas_rls_definer', 'MEMBER')
                AND (
                    SELECT pg_get_userbyid(p.proowner) = current_user
                    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                    WHERE n.nspname = 'public' AND p.proname = 'list_active_project_orgs'
                )
            )
        ) THEN
            ALTER FUNCTION public.list_active_project_orgs() OWNER TO veritas_rls_definer;
        END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_migrator') THEN
        IF v_is_super OR v_schema_owner = current_user THEN
            GRANT USAGE, CREATE ON SCHEMA public TO veritas_migrator;
        END IF;
        IF v_is_super THEN
            FOR tbl IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
                EXECUTE format('ALTER TABLE public.%I OWNER TO veritas_migrator', tbl);
            END LOOP;
            FOR seq IN SELECT sequencename FROM pg_sequences WHERE schemaname = 'public' LOOP
                EXECUTE format('ALTER SEQUENCE public.%I OWNER TO veritas_migrator', seq);
            END LOOP;
            IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'app_current_org_ids') THEN
                ALTER FUNCTION public.app_current_org_ids() OWNER TO veritas_migrator;
            END IF;
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_rls_definer') THEN
                EXECUTE 'GRANT veritas_rls_definer TO veritas_migrator';
            END IF;
        END IF;

        IF (v_is_super OR current_user = 'veritas_migrator') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_app') THEN
            EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE veritas_migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO veritas_app';
            EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE veritas_migrator IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO veritas_app';
            EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE veritas_migrator IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC';
            EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE veritas_migrator REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC';
        END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_app') THEN
        IF v_is_super OR v_schema_owner = current_user THEN
            GRANT USAGE ON SCHEMA public TO veritas_app;
            REVOKE CREATE ON SCHEMA public FROM veritas_app;
        END IF;
        GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO veritas_app;
        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO veritas_app;
        IF to_regclass('public.alembic_version') IS NOT NULL THEN
            REVOKE ALL ON TABLE public.alembic_version FROM veritas_app;
        END IF;
        IF to_regclass('public.audit_events') IS NOT NULL THEN
            REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.audit_events FROM veritas_app;
        END IF;
        IF to_regclass('public.revoked_tokens') IS NOT NULL THEN
            REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.revoked_tokens FROM veritas_app;
        END IF;
        IF EXISTS (
            SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname = 'app_current_org_ids'
        ) THEN
            GRANT EXECUTE ON FUNCTION public.app_current_org_ids() TO veritas_app;
        END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_worker') THEN
        REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM veritas_worker;
        REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM veritas_worker;
        IF v_is_super OR v_schema_owner = current_user THEN
            GRANT USAGE ON SCHEMA public TO veritas_worker;
            REVOKE CREATE ON SCHEMA public FROM veritas_worker;
        END IF;
        IF to_regclass('public.organizations') IS NOT NULL THEN
            GRANT SELECT ON TABLE public.organizations TO veritas_worker;
        END IF;
        IF to_regclass('public.projects') IS NOT NULL THEN
            GRANT SELECT, UPDATE ON TABLE public.projects TO veritas_worker;
        END IF;
        IF to_regclass('public.drift_reference_distributions') IS NOT NULL THEN
            GRANT SELECT ON TABLE public.drift_reference_distributions TO veritas_worker;
        END IF;
        IF to_regclass('public.traces') IS NOT NULL THEN
            GRANT SELECT ON TABLE public.traces TO veritas_worker;
        END IF;
        IF to_regclass('public.drift_events') IS NOT NULL THEN
            GRANT SELECT, INSERT, UPDATE ON TABLE public.drift_events TO veritas_worker;
        END IF;
        IF to_regclass('public.audit_events') IS NOT NULL THEN
            GRANT SELECT, INSERT ON TABLE public.audit_events TO veritas_worker;
        END IF;
        IF EXISTS (
            SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.proname = 'app_current_org_ids'
        ) THEN
            GRANT EXECUTE ON FUNCTION public.app_current_org_ids() TO veritas_worker;
        END IF;
    END IF;

    -- Harden ACLs on veritas_rls_definer-owned SECURITY DEFINER helpers
    IF NOT v_is_super
       AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_rls_definer')
       AND pg_has_role(current_user, 'veritas_rls_definer', 'MEMBER') THEN
        EXECUTE 'SET LOCAL ROLE veritas_rls_definer';
        v_switched := true;
    END IF;

    IF EXISTS (
        SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'resolve_api_key_org_id'
    ) THEN
        REVOKE ALL ON FUNCTION public.resolve_api_key_org_id(text) FROM PUBLIC;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_app') THEN
            GRANT EXECUTE ON FUNCTION public.resolve_api_key_org_id(text) TO veritas_app;
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_worker') THEN
            REVOKE EXECUTE ON FUNCTION public.resolve_api_key_org_id(text) FROM veritas_worker;
        END IF;
    END IF;

    IF EXISTS (
        SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proname = 'list_active_project_orgs'
    ) THEN
        REVOKE ALL ON FUNCTION public.list_active_project_orgs() FROM PUBLIC;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_app') THEN
            REVOKE EXECUTE ON FUNCTION public.list_active_project_orgs() FROM veritas_app;
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_worker') THEN
            GRANT EXECUTE ON FUNCTION public.list_active_project_orgs() TO veritas_worker;
        END IF;
    END IF;

    IF v_switched THEN
        EXECUTE 'RESET ROLE';
    END IF;
END
$$;
"""


def harden_db_functions_and_privileges(conn: Connection) -> None:
    """Applies pg_catalog-pinned SECURITY DEFINER functions and role ACLs."""
    if conn.dialect.name != "postgresql":
        return
    conn.execute(text(HARDENED_DB_FUNCTIONS_SQL))
    conn.execute(text(RECONCILE_PRIVILEGES_SQL))


def fetch_current_role_flags(conn: Connection) -> dict:
    """Inspects current PostgreSQL session identity and privilege flags."""
    if conn.dialect.name != "postgresql":
        return {"dialect": conn.dialect.name, "rolname": "sqlite", "rolsuper": False, "rolbypassrls": False}
    row = conn.execute(
        text(
            "SELECT current_user, r.rolsuper, r.rolbypassrls "
            "FROM pg_roles r WHERE r.rolname = current_user"
        )
    ).fetchone()
    if not row:
        return {"dialect": "postgresql", "rolname": "unknown", "rolsuper": False, "rolbypassrls": False}
    return {
        "dialect": "postgresql",
        "rolname": str(row[0]),
        "rolsuper": bool(row[1]),
        "rolbypassrls": bool(row[2]),
    }
