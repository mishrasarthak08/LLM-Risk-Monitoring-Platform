#!/bin/sh
set -eu

: "${POSTGRES_USER:?POSTGRES_USER is required}"
: "${POSTGRES_DB:?POSTGRES_DB is required}"
: "${MIGRATOR_DB_USER:=veritas_migrator}"
: "${APP_DB_USER:=veritas_app}"
: "${WORKER_DB_USER:=veritas_worker}"
: "${MIGRATOR_DB_PASSWORD:?MIGRATOR_DB_PASSWORD is required}"
: "${APP_DB_PASSWORD:?APP_DB_PASSWORD is required}"
: "${WORKER_DB_PASSWORD:?WORKER_DB_PASSWORD is required}"

if [ "$MIGRATOR_DB_USER" = "$POSTGRES_USER" ] || [ "$APP_DB_USER" = "$POSTGRES_USER" ] || [ "$WORKER_DB_USER" = "$POSTGRES_USER" ]; then
  echo "Error: runtime and migration roles must be distinct from POSTGRES_USER." >&2
  exit 1
fi
if [ "$APP_DB_USER" = "$MIGRATOR_DB_USER" ] || [ "$WORKER_DB_USER" = "$MIGRATOR_DB_USER" ] || [ "$APP_DB_USER" = "$WORKER_DB_USER" ]; then
  echo "Error: MIGRATOR_DB_USER, APP_DB_USER, and WORKER_DB_USER must be distinct roles." >&2
  exit 1
fi
if [ "$MIGRATOR_DB_USER" = "veritas_rls_definer" ] || [ "$APP_DB_USER" = "veritas_rls_definer" ] || [ "$WORKER_DB_USER" = "veritas_rls_definer" ]; then
  echo "Error: veritas_rls_definer is a non-login system boundary role." >&2
  exit 1
fi

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  -v migrator_user="$MIGRATOR_DB_USER" \
  -v migrator_pw="$MIGRATOR_DB_PASSWORD" \
  -v app_user="$APP_DB_USER" \
  -v app_pw="$APP_DB_PASSWORD" \
  -v worker_user="$WORKER_DB_USER" \
  -v worker_pw="$WORKER_DB_PASSWORD" <<'EOSQL'
SELECT
  set_config('veritas.m_user', :'migrator_user', false),
  set_config('veritas.m_pw', :'migrator_pw', false),
  set_config('veritas.a_user', :'app_user', false),
  set_config('veritas.a_pw', :'app_pw', false),
  set_config('veritas.w_user', :'worker_user', false),
  set_config('veritas.w_pw', :'worker_pw', false);

DO $$
DECLARE
    m_user text := current_setting('veritas.m_user');
    m_pw text := current_setting('veritas.m_pw');
    a_user text := current_setting('veritas.a_user');
    a_pw text := current_setting('veritas.a_pw');
    w_user text := current_setting('veritas.w_user');
    w_pw text := current_setting('veritas.w_pw');
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'veritas_rls_definer') THEN
        CREATE ROLE veritas_rls_definer
            NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS;
    ELSE
        ALTER ROLE veritas_rls_definer
            NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = m_user) THEN
        EXECUTE format(
            'CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT PASSWORD %L',
            m_user, m_pw
        );
    ELSE
        EXECUTE format(
            'ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT PASSWORD %L',
            m_user, m_pw
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = a_user) THEN
        EXECUTE format(
            'CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
            a_user, a_pw
        );
    ELSE
        EXECUTE format(
            'ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
            a_user, a_pw
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = w_user) THEN
        EXECUTE format(
            'CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
            w_user, w_pw
        );
    ELSE
        EXECUTE format(
            'ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
            w_user, w_pw
        );
    END IF;
END
$$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO veritas_rls_definer;
GRANT veritas_rls_definer TO :"migrator_user";
GRANT USAGE, CREATE ON SCHEMA public TO :"migrator_user";
GRANT USAGE ON SCHEMA public TO :"app_user";
GRANT USAGE ON SCHEMA public TO :"worker_user";

ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator_user" IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator_user" IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator_user" IN SCHEMA public
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator_user"
    REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
EOSQL
