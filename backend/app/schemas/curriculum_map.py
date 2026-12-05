from typing import Literal

from pydantic import BaseModel, Field


class CplMapRow(BaseModel):
    cpl_code: str
    cpl_title: str | None = None
    cpmk_code: str
    cpmk_title: str | None = None
    semesters: dict[str, list[str]]
    unassigned: list[str]
    estimasi: bool


class CourseMeta(BaseModel):
    code: str
    name: str | None = None
    semester_ke: int | None = None
    sks: int | None = None
    mapping_status: str


class CplMapResp(BaseModel):
    headers: list[str]
    rows: list[CplMapRow]
    courses: list[CourseMeta]
    note: str


class CourseMetaPatch(BaseModel):
    semester_ke: int | None = Field(default=None, ge=1, le=8)
    sks: int | None = Field(default=None, ge=1, le=24)
    mapping_status: Literal["ESTIMASI", "RESMI"] | None = None
