import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

# Peran: Admin dan Dosen.
# "viewer" dipertahankan untuk akun lama / register lokal (read-only).
Role = Literal["admin", "dosen", "viewer"]
ROLES: tuple[str, ...] = ("admin", "dosen", "viewer")


class UserBase(BaseModel):
    email: EmailStr
    full_name: str | None = None


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)
    # Ignored by public register — always viewer. Seed may pass admin.
    role: Role = "viewer"


def _clean_name(value: str | None) -> str | None:
    if value is None:
        return None
    value = " ".join(value.split())
    if not value:
        raise ValueError("Nama wajib diisi")
    return value


class UserAdminCreate(BaseModel):
    """Admin membuat akun (US-03): nama, identitas login (email), peran, kata sandi awal."""

    email: EmailStr
    full_name: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    role: Role = "dosen"

    _name = field_validator("full_name")(_clean_name)


class UserUpdate(BaseModel):
    """Admin memperbarui akun (US-04/US-05). Semua opsional; kirim hanya yang berubah."""

    email: EmailStr | None = None
    full_name: str | None = Field(default=None, max_length=255)
    role: Role | None = None
    is_active: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)

    _name = field_validator("full_name")(_clean_name)


class UserRead(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    is_active: bool
    role: str
    created_at: datetime
