#!/usr/bin/env python3
"""Canonical backend & SDK smoke test."""
import sys
import traceback


def run_smoke_test() -> None:
    print("Running CI smoke test...")

    try:
        # Canonical FastAPI application & core modules
        import backend.app.main  # noqa: F401
        import backend.app.core.config  # noqa: F401
        import backend.app.core.security  # noqa: F401
        import backend.app.models  # noqa: F401
        import backend.app.services.audit_service  # noqa: F401
        import backend.app.services.regression_service  # noqa: F401
        import backend.app.evaluators.judge  # noqa: F401
        import backend.app.worker  # noqa: F401

        # Python SDK modules
        import sdk.python.veritas.client  # noqa: F401
        import sdk.python.veritas.tracer  # noqa: F401

        print("All canonical backend and SDK modules imported successfully.")
    except Exception as exc:
        print(f"Smoke test failed! Import error: {exc}")
        traceback.print_exc()
        sys.exit(1)

    print("Smoke test passed. System is ready for CI.")
    sys.exit(0)


if __name__ == "__main__":
    run_smoke_test()
