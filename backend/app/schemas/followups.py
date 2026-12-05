import uuid

from pydantic import BaseModel


class FollowupWrite(BaseModel):
    cpl_code: str
    course_code: str
    sub_cpmk_code: str | None = None
    semester: str
    tindakan: str
    pic: str
    semester_target: str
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
    evaluation: "EvaluationRead | None" = None
    latest_semester_key: int = 0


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


class FollowupCplOption(BaseModel):
    code: str
    title: str
    percent: float | None = None
    status: str
    below_threshold: bool


class FollowupSemesterOption(BaseModel):
    value: str
    key: int


class FollowupCourseOption(BaseModel):
    code: str
    name: str | None
    percent: float | None = None
    mapping_status: str
    cpl_codes: list[str]
    semesters: list[FollowupSemesterOption]


class FollowupSubOption(BaseModel):
    code: str
    title: str
    percent: float | None = None


class FollowupDefaults(BaseModel):
    semester: str | None
    semester_target: str | None


class FollowupFormOptions(BaseModel):
    cpls: list[FollowupCplOption]
    courses: list[FollowupCourseOption]
    sub_cpmks: list[FollowupSubOption]
    semesters: list[FollowupSemesterOption]
    target_semesters: list[str]
    followup_targets: list[str]
    pic_suggestions: list[str]
    defaults: FollowupDefaults
    threshold_percent: float
