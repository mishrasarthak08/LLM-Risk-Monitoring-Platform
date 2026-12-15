"""
VERITAS AI — Governance Reports & Evidence Package Router
"""
import re
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.services.report_service import generate_governance_package, export_regression_csv
from backend.app.api.deps import ProjectAuthContext, require_project_access

router = APIRouter(prefix="/reports", tags=["Governance Reports (SR 11-7)"])

require_report_read = require_project_access(allowed_roles=("OWNER", "ADMIN", "MEMBER", "VIEWER"))


def _safe_filename_slug(slug: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]", "_", slug or "project")
    return cleaned[:80] or "project"


@router.get("/governance-package")
def get_governance_dossier(
    ctx: ProjectAuthContext = Depends(require_report_read),
    db: Session = Depends(get_db),
):
    return generate_governance_package(
        db=db,
        project_id=ctx.project.id,
        project_name=ctx.project.name,
    )


@router.get("/regressions-csv")
def get_regressions_csv(
    ctx: ProjectAuthContext = Depends(require_report_read),
    db: Session = Depends(get_db),
):
    csv_data = export_regression_csv(db=db, project_id=ctx.project.id)
    safe_slug = _safe_filename_slug(ctx.project.slug)
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="veritas_regressions_{safe_slug}.csv"'},
    )

