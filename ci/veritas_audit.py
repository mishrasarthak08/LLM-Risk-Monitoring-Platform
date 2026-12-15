#!/usr/bin/env python3
"""
VERITAS AI — Cryptographic Audit Trail Verification CLI
Performs mathematical verification of the append-only SHA-256 hash chain for an explicit project.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.app.core.database import SessionLocal
from backend.app.models.tenant import Project
from backend.app.services.audit_service import verify_audit_chain


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify VERITAS AI cryptographic audit chain for a project.")
    parser.add_argument(
        "--project-slug",
        default=os.getenv("VERITAS_PROJECT_SLUG", ""),
        help="Explicit project slug to verify (or set VERITAS_PROJECT_SLUG).",
    )
    args = parser.parse_args()

    slug = (args.project_slug or "").strip()
    if not slug:
        print("Error: --project-slug or VERITAS_PROJECT_SLUG must be specified explicitly.")
        sys.exit(2)

    print("=" * 70)
    print("VERITAS AI — Cryptographic Audit Ledger Integrity Verification")
    print("=" * 70)

    db = SessionLocal()
    try:
        project = db.query(Project).filter(Project.slug == slug).first()
        if not project:
            print(f"Error: Project '{slug}' not found in database.")
            sys.exit(1)

        print(f"Auditing Project: {project.name} ({project.id})")
        res = verify_audit_chain(db, project.id)

        print("\nVerification Results:")
        print(f" Status:             {'UNBROKEN / VALID' if res['is_valid'] else 'COMPROMISED'}")
        print(f" Total Records:      {res['total_records']}")
        print(f" Head Hash:          {res.get('head_hash')}")
        print(f" Diagnostics:        {res['message']}")
        print("=" * 70)

        sys.exit(0 if res["is_valid"] else 1)
    finally:
        db.close()


if __name__ == "__main__":
    main()
