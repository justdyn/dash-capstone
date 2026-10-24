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


class ImportPreviewRead(BaseModel):
    components: list[ImportComponentPreview]


class ImportErrorItem(BaseModel):
    row: int | None = None
    column: str | None = None
    message: str
