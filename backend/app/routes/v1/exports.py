from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel, Field

from app.routes.deps import CurrentUser, DbSession
from app.services.export_cpl import build_export

router = APIRouter(tags=["exports"])


class ExportBody(BaseModel):
    format: str = Field(pattern="^(csv|xlsx)$")
    course_code: str = Field(min_length=1)
    semesters: list[str] = Field(default_factory=list)
    cpl_codes: list[str] = Field(default_factory=list)


@router.post("/exports")
def post_export(db: DbSession, user: CurrentUser, body: ExportBody) -> Response:
    payload, media, name = build_export(
        db, body.course_code, body.semesters, body.cpl_codes, body.format
    )
    return Response(
        content=payload,
        media_type=media,
        headers={"Content-Disposition": f'attachment; filename="{name}"'},
    )
