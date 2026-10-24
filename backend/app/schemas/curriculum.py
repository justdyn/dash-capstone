import uuid

from pydantic import BaseModel, ConfigDict, Field


class CplRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    title: str


class SubCpmkRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    title: str
    simkur_code: str | None = None


class CplContributionRead(BaseModel):
    cpl: CplRead
    weight: float | None = None


class CpmkTreeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    title: str
    cpl_contributions: list[CplContributionRead] = Field(default_factory=list)
    sub_cpmks: list[SubCpmkRead] = Field(default_factory=list)


class CourseMappingRead(BaseModel):
    course_code: str
    course_name: str | None = None
    mapping_status: str = "ESTIMASI"
    formula_version: str
    weight_source: str
    cpmks: list[CpmkTreeRead] = Field(default_factory=list)


class MappingStatusWrite(BaseModel):
    mapping_status: str = Field(pattern="^(ESTIMASI|RESMI)$")


class MappingSeedResult(BaseModel):
    course_code: str
    cpl_count: int
    cpmk_count: int
    sub_cpmk_count: int
    components_linked: int
