#!/usr/bin/env python3
"""
VERITAS AI — Idempotent PostgreSQL Privilege Separation Provisioning CLI

Safely provisions separated PostgreSQL identities on BOTH fresh databases
and existing populated PostgreSQL volumes without dropping data or tables:
  - veritas_rls_definer (NOLOGIN, NOSUPERUSER, BYPASSRLS)
  - veritas_migrator    (LOGIN, NOSUPERUSER, NOBYPASSRLS)
  - veritas_app         (LOGIN, NOSUPERUSER, NOBYPASSRLS)
  - veritas_worker      (LOGIN, NOSUPERUSER, NOBYPASSRLS)

Usage:
  ADMIN_DATABASE_URL=postgresql+psycopg2://admin:pw@localhost:5432/veritas_ai_dev \
  MIGRATOR_DB_PASSWORD=... APP_DB_PASSWORD=... WORKER_DB_PASSWORD=... \
  PYTHONPATH=. .venv/bin/python backend/app/scripts/provision_postgres_roles.py
"""
import argparse
import os
import sys
from typing import Dict

from sqlalchemy import create_engine, text

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../..")))

from backend.app.core.db_roles import (  # noqa: E402
    APP_ROLE,
    MIGRATOR_ROLE,
    RLS_DEFINER_ROLE,
    WORKER_ROLE,
    harden_db_functions_and_privileges,
)


def _normalize_pg_url(raw: str) -> str:
    cleaned = (raw or "").strip()
    if cleaned.startswith("postgres://"):
        return cleaned.replace("postgres://", "postgresql+psycopg2://", 1)
    if cleaned.startswith("postgresql://") and "+psycopg2" not in cleaned:
        return cleaned.replace("postgresql://", "postgresql+psycopg2://", 1)
    return cleaned


def _ensure_roles(conn, passwords: Dict[str, str]) -> None:
    # 1. Non-login SECURITY DEFINER owner role (BYPASSRLS, NOSUPERUSER)
    conn.execute(
        text("SELECT set_config('veritas.provision_role', :rname, true)"),
        {"rname": RLS_DEFINER_ROLE},
    )
    conn.execute(
        text(
            """
            DO $$
            DECLARE
                v_role text := current_setting('veritas.provision_role', true);
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_role) THEN
                    EXECUTE format(
                        'CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS',
                        v_role
                    );
                ELSE
                    EXECUTE format(
                        'ALTER ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS',
                        v_role
                    );
                END IF;
            END
            $$;
            """
        )
    )
    conn.execute(text("SELECT set_config('veritas.provision_role', '', true)"))

    # 2. Dedicated login roles (all NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS)
    for role_name in (MIGRATOR_ROLE, APP_ROLE, WORKER_ROLE):
        inherit_opt = "NOINHERIT" if role_name == MIGRATOR_ROLE else "INHERIT"
        pw = passwords.get(role_name, "").strip()
        if not pw or len(pw) < 12:
            raise ValueError(
                f"Strong password (>= 12 chars) is required for role '{role_name}'."
            )
        conn.execute(
            text(
                "SELECT set_config('veritas.provision_role', :rname, true), "
                "set_config('veritas.provision_inherit', :inh, true), "
                "set_config('veritas.provision_pw', :pw, true)"
            ),
            {"rname": role_name, "inh": inherit_opt, "pw": pw},
        )
        conn.execute(
            text(
                """
                DO $$
                DECLARE
                    v_role text := current_setting('veritas.provision_role', true);
                    v_inh text := current_setting('veritas.provision_inherit', true);
                    v_pw text := current_setting('veritas.provision_pw', true);
                BEGIN
                    IF v_inh NOT IN ('NOINHERIT', 'INHERIT') THEN
                        RAISE EXCEPTION 'Invalid inherit option';
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_role) THEN
                        EXECUTE format(
                            'CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS ' || v_inh || ' PASSWORD %L',
                            v_role, v_pw
                        );
                    ELSE
                        EXECUTE format(
                            'ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS ' || v_inh || ' PASSWORD %L',
                            v_role, v_pw
                        );
                    END IF;
                END
                $$;
                """
            )
        )
        conn.execute(
            text(
                "SELECT set_config('veritas.provision_role', '', true), "
                "set_config('veritas.provision_inherit', '', true), "
                "set_config('veritas.provision_pw', '', true)"
            )
        )


def verify_privilege_posture(conn) -> Dict[str, object]:
    roles = conn.execute(
        text(
            """
            SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolcanlogin
            FROM pg_roles
            WHERE rolname IN ('veritas_rls_definer', 'veritas_migrator', 'veritas_app', 'veritas_worker')
            ORDER BY rolname
            """
        )
    ).fetchall()
    role_map = {
        r[0]: {
            "rolsuper": bool(r[1]),
            "rolbypassrls": bool(r[2]),
            "rolcreatedb": bool(r[3]),
            "rolcreaterole": bool(r[4]),
            "rolcanlogin": bool(r[5]),
        }
        for r in roles
    }

    public_can_create = bool(
        conn.execute(text("SELECT has_schema_privilege('public', 'public', 'CREATE')")).scalar()
    )
    bad_memberships = conn.execute(
        text(
            """
            SELECT m.rolname, r.rolname
            FROM pg_auth_members am
            JOIN pg_roles m ON m.oid = am.member
            JOIN pg_roles r ON r.oid = am.roleid
            WHERE m.rolname IN ('veritas_app', 'veritas_worker')
               OR (m.rolname = 'veritas_migrator' AND r.rolname <> 'veritas_rls_definer')
            """
        )
    ).fetchall()
    global_fn_defacl_row = conn.execute(
        text(
            """
            SELECT
                EXISTS (
                    SELECT 1 FROM pg_default_acl d
                    WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = 'veritas_migrator')
                      AND d.defaclnamespace = 0
                      AND d.defaclobjtype = 'f'
                ) AS has_rule,
                EXISTS (
                    SELECT 1
                    FROM pg_default_acl d, aclexplode(d.defaclacl) a
                    WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = 'veritas_migrator')
                      AND d.defaclnamespace = 0
                      AND d.defaclobjtype = 'f'
                      AND a.grantee = 0
                ) AS public_granted
            """
        )
    ).fetchone()
    fn_default_revoked = bool(global_fn_defacl_row and global_fn_defacl_row[0] and not global_fn_defacl_row[1])

    def _priv_ok() -> bool:
        expected = {
            RLS_DEFINER_ROLE: (False, True, False),
            MIGRATOR_ROLE: (False, False, True),
            APP_ROLE: (False, False, True),
            WORKER_ROLE: (False, False, True),
        }
        for rname, (sup, byp, login) in expected.items():
            info = role_map.get(rname)
            if not info:
                return False
            if (info["rolsuper"], info["rolbypassrls"], info["rolcanlogin"]) != (sup, byp, login):
                return False
            if info["rolcreatedb"] or info["rolcreaterole"]:
                return False
        return not public_can_create and len(bad_memberships) == 0 and fn_default_revoked

    return {
        "roles": role_map,
        "public_schema_create_revoked": not public_can_create,
        "unexpected_role_memberships": [f"{r[0]}->{r[1]}" for r in bad_memberships],
        "global_function_default_execute_revoked": fn_default_revoked,
        "ok": _priv_ok(),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Provision separated VERITAS AI PostgreSQL roles idempotently.")
    parser.add_argument(
        "--admin-url",
        default=os.getenv("ADMIN_DATABASE_URL") or os.getenv("DATABASE_URL") or "",
        help="Administrative PostgreSQL connection URL used solely for role provisioning.",
    )
    parser.add_argument("--verify-only", action="store_true", help="Inspect role posture without mutating.")
    args = parser.parse_args()

    admin_url = _normalize_pg_url(args.admin_url)
    if not admin_url or not admin_url.startswith("postgresql+psycopg2://"):
        print("Error: Valid PostgreSQL ADMIN_DATABASE_URL (or --admin-url) is required.", file=sys.stderr)
        return 2

    engine = create_engine(admin_url)
    try:
        with engine.begin() as conn:
            if not args.verify_only:
                passwords = {
                    MIGRATOR_ROLE: os.getenv("MIGRATOR_DB_PASSWORD", ""),
                    APP_ROLE: os.getenv("APP_DB_PASSWORD", ""),
                    WORKER_ROLE: os.getenv("WORKER_DB_PASSWORD", ""),
                }
                _ensure_roles(conn, passwords)
                harden_db_functions_and_privileges(conn)

            posture = verify_privilege_posture(conn)
            print(
                f"Privilege verification: ok={posture['ok']}, "
                f"public_create_revoked={posture['public_schema_create_revoked']}, "
                f"roles={sorted(posture['roles'].keys())}"
            )
            return 0 if posture["ok"] else 1
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())
