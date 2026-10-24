import uuid

from pydantic import BaseModel, Field


class FollowupWrite(BaseModel):
    cpl_code: str = Field(min_length=1)
    course_code: str = Field(min_length=1)
    sub_cpmk_code: str | None = None
    semester: str = Field(min_length=1)
    tindakan: str = Field(min_length=1)
    pic: str = Field(min_length=1)
    semester_target: str = Field(min_length=1)
    catatan_peningkatan: str | None = None


class FollowupPatch(BaseModel):
    tindakan: str | None = None
    pic: str | None = None
    semester_target: str | None = None
    sub_cpmk_code: str | None = None
    catatan_peningkatan: str | None = None
    status: str | None = None


class FollowupRead(BaseModel):
    id: uuid.UUID
    cpl_code: str
    course_code: str
    sub_cpmk_code: str | None = None
    semester: str
    tindakan: str
    pic: str
    semester_target: str
    semester_target_key: int
    status: str
    catatan_peningkatan: str | None = None


class EvalSide(BaseModel):
    semester: str
    pct_capai: float | None = None
    n: int


class EvaluationRead(BaseModel):
    followup_id: uuid.UUID
    before: EvalSide | None = None
    after: EvalSide | None = None
    delta_pp: float | None = None
    reason: str | None = None
