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
    met_threshold: bool | None = None


class StudentCpmkItem(BaseModel):
    code: str
    title: str
    percent: float | None = None
    sub_cpmks: dict[str, dict[str, float | str | None]] = Field(default_factory=dict)


class StudentComponentScore(BaseModel):
    code: str
    label: str | None = None
    score: float | None = None


class StudentCplBreakdown(BaseModel):
    nim: str
    name: str | None = None
    course_code: str
    semester: str | None = None
    formula_version: str
    threshold_percent: float | None = None
    cpls: list[StudentCplItem] = Field(default_factory=list)
    cpmks: list[StudentCpmkItem] = Field(default_factory=list)
    scores: list[StudentComponentScore] = Field(default_factory=list)


class StudentTermBreakdown(StudentCplBreakdown):
    study_semester: int | None = None


class CplProfileItem(BaseModel):
    code: str
    title: str
    percent: float | None = None
    met_threshold: bool = False


class CplTimelinePoint(BaseModel):
    study_semester: int
    percent: float | None = None
    met_threshold: bool = False


class CplTimelineItem(BaseModel):
    code: str
    title: str
    points: list[CplTimelinePoint] = Field(default_factory=list)


class StudentPortfolio(BaseModel):
    nim: str
    name: str | None = None
    angkatan: int | None = None
    formula_version: str
    threshold_percent: float
    terms: list[StudentTermBreakdown] = Field(default_factory=list)
    cpl_profile: list[CplProfileItem] = Field(default_factory=list)
    cpl_timeline: list[CplTimelineItem] = Field(default_factory=list)
    courses: list[StudentCplBreakdown] = Field(default_factory=list)


class RecomputeResult(BaseModel):
    mode: str
    formula_version: str


class MetricParams(BaseModel):
    skor_min: float
    proporsi_min: float
    min_n: int
    is_official: bool


class UnitMetric(BaseModel):
    level: str
    code: str
    title: str
    course_code: str | None = None
    n: int
    rata_skor: float | None = None
    pct_capai: float | None = None
    status: str


class MetricsResp(BaseModel):
    formula_version: str
    params: MetricParams
    mapping_status: str
    v1_cpls: list[CplAggregateItem] = Field(default_factory=list)
    units: list[UnitMetric] = Field(default_factory=list)


class TrendPoint(BaseModel):
    semester: str
    semester_key: int
    class_section: str | None = None
    level: str
    code: str
    title: str | None = None
    n: int
    rata_skor: float | None = None
    pct_capai: float | None = None
    status: str


class AssessmentFlag(BaseModel):
    no: str | None = None
    nama: str | None = None
    kategori: str | None = None
    bobot: float | None = None
    rata: float | None = None
    pct_below: float | None = None
    flag: str | None = None


class Contributor(BaseModel):
    level: str
    code: str
    title: str
    course_code: str
    rata_skor: float | None = None
    pct_capai: float | None = None
    effective_weight: float
    gap_score: float
    assessments: list[AssessmentFlag] = Field(default_factory=list)


class HistogramBin(BaseModel):
    lo: int
    hi: int
    count: int


class DistributionResp(BaseModel):
    bins: list[HistogramBin] = Field(default_factory=list)
    n: int


class SensitivityRow(BaseModel):
    skor_min: int
    pct_capai: float | None = None
    n: int
    status: str


class StudentListItem(BaseModel):
    nim: str
    name: str | None
    angkatan: int | None
    cpl_met: int
    cpl_total: int


class StudentListResp(BaseModel):
    students: list[StudentListItem] = Field(default_factory=list)


class SensitivityResp(BaseModel):
    semester: str | None = None
    rows: list[SensitivityRow] = Field(default_factory=list)


class ClassSheetComponent(BaseModel):
    id: str
    week: str = ""
    label: str
    weight: float | None = None
    class_mean: float | None = None


class ClassSheetStudent(BaseModel):
    nim: str
    name: str
    components: list[float | None]
    total: float | None = None


class ClassSheetKpis(BaseModel):
    n: int
    weighted_mean: float | None = None
    weighted_median: float | None = None
    components_below_70: int
    component_count: int
    low_score_students: int


class ClassSheetResp(BaseModel):
    meta: dict[str, str | None]
    components: list[ClassSheetComponent]
    kpis: ClassSheetKpis
    students: list[ClassSheetStudent]


class ProgramContributor(BaseModel):
    course_code: str
    course_name: str | None = None
    sks: int | None = None
    semester_ke: int | None = None
    mapping_status: str
    n: int
    pct_capai: float | None = None
    status: str


class ProgramTrendPoint(TrendPoint):
    contributors: list[ProgramContributor]


class ProgramCpl(BaseModel):
    code: str
    title: str | None = None
    weighting: str
    n: int
    rata_skor: float | None = None
    pct_capai: float | None = None
    status: str
    contributors: list[ProgramContributor]


class ExcludedCourse(BaseModel):
    course_code: str
    course_name: str | None = None
    reason: str


class ProgramResp(BaseModel):
    formula_version: str
    params: MetricParams
    n_students: int
    filters: dict[str, str | int | None]
    cpls: list[ProgramCpl]
    excluded_courses: list[ExcludedCourse]
    warnings: list[str]
