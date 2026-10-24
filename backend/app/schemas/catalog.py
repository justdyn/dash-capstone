import uuid

from pydantic import BaseModel, Field


class FiltersRead(BaseModel):
    semesters: list[str]
    classes: list[str]
    angkatan: list[int]
    courses: list[str]


class ThresholdRead(BaseModel):
    id: uuid.UUID
    scope: str
    cpl_code: str | None = None
    skor_min: float
    proporsi_min: float
    is_official: bool
    note: str | None = None


class ThresholdUpsert(BaseModel):
    scope: str = Field(pattern="^(global|cpl)$")
    cpl_code: str | None = None
    skor_min: float = Field(ge=0, le=100)
    proporsi_min: float = Field(gt=0, le=1)
    is_official: bool = False
    note: str | None = None
