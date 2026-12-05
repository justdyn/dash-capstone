import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ImportBatchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    course_code: str
    semester: str
    class_section: str | None
    filename: str
    status: str
    student_count: int
    component_count: int
    angkatan: int | None = None
    created_at: datetime


class ImportComponentPreview(BaseModel):
    simkur_code: str
    label: str | None = None
    suggested_weight: float | None = None


class ImportErrorItem(BaseModel):
    row: int | None = None
    column: str | None = None
    message: str


class ImportCategoryPreview(BaseModel):
    name: str
    percent: float
    components: list[str] = []


class ImportPreviewRead(BaseModel):
    course_code: str | None = None
    course_name: str | None = None
    class_section: str | None = None
    student_count: int = 0
    weight_sum: float | None = None
    components: list[ImportComponentPreview]
    warnings: list[ImportErrorItem] = []
    categories: list[ImportCategoryPreview] = []


class UnmappedComponent(BaseModel):
    simkur_code: str
    label: str | None = None
    weight: float


class ImportMappingStatus(BaseModel):
    unmapped_components: list[UnmappedComponent] = []
    mapped_weight_pct: float = 0.0


class StudentUpsertSummary(BaseModel):
    created: int = 0
    updated: int = 0
    unchanged: int = 0
    angkatan_changed: int = 0


class ImportResultRead(ImportBatchRead):
    unmapped_components: list[UnmappedComponent] = []
    mapped_weight_pct: float = 0.0
    students: StudentUpsertSummary = StudentUpsertSummary()
