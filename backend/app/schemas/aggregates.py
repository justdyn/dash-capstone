from pydantic import BaseModel, Field


class CpmkContributor(BaseModel):
    cpmk_code: str
    cpmk_title: str
    cpmk_percent: float | None = None
    weight: float | None = None
    contribution_estimate: float | None = None


class CplAggregateItem(BaseModel):
    code: str
    title: str
    percent: float | None = None
    student_count: int = 0
    met_threshold: bool = False
    contributors: list[CpmkContributor] = Field(default_factory=list)


class CourseCplSummary(BaseModel):
    course_code: str
    course_name: str | None = None
    semester: str | None = None
    threshold_percent: float
    student_count: int
    formula_version: str
    cpls: list[CplAggregateItem] = Field(default_factory=list)


class StudentCplItem(BaseModel):
    code: str
    title: str
    percent: float | None = None


class StudentCpmkItem(BaseModel):
    code: str
    title: str
    percent: float | None = None
    sub_cpmks: dict[str, dict[str, float | str | None]] = Field(default_factory=dict)


class StudentCplBreakdown(BaseModel):
    nim: str
    name: str | None = None
    course_code: str
    semester: str | None = None
    formula_version: str
    threshold_percent: float | None = None
    cpls: list[StudentCplItem] = Field(default_factory=list)
    cpmks: list[StudentCpmkItem] = Field(default_factory=list)


class StudentPortfolio(BaseModel):
    nim: str
    name: str | None = None
    formula_version: str
    threshold_percent: float
    courses: list[StudentCplBreakdown] = Field(default_factory=list)


class RecomputeResult(BaseModel):
    mode: str
    formula_version: str
