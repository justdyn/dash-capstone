"""Manajemen akun pengguna oleh Admin (US-03, US-04, US-05).

Akun tidak pernah dihapus permanen: penonaktifan menjaga riwayat
(mis. tindak lanjut yang dibuat akun tsb) tetap utuh.
"""

import uuid

from sqlalchemy.orm import Session

from app.controllers.user import user_controller
from app.core.security import hash_password
from app.exceptions import AppException, UserAlreadyExistsError, UserNotFoundError
from app.models.user import User
from app.schemas.user import UserAdminCreate, UserCreate, UserUpdate


def list_users(db: Session, q: str | None, role: str | None, is_active: bool | None) -> list[User]:
    return user_controller.list_filtered(db, (q or "").strip() or None, role, is_active)


def get_user(db: Session, user_id: uuid.UUID) -> User:
    user = user_controller.get(db, user_id)
    if not user:
        raise UserNotFoundError()
    return user


def create_user(db: Session, body: UserAdminCreate) -> User:
    if user_controller.get_by_email(db, body.email):
        raise UserAlreadyExistsError()
    return user_controller.create(
        db,
        UserCreate(
            email=body.email.lower(),
            full_name=body.full_name,
            password=body.password,
            role=body.role,
        ),
    )


def update_user(db: Session, actor: User, user_id: uuid.UUID, body: UserUpdate) -> User:
    user = get_user(db, user_id)
    changes = body.model_dump(exclude_unset=True)
    # Kolom wajib tidak boleh dikosongkan lewat null.
    for key in ("email", "full_name", "role", "is_active"):
        if key in changes and changes[key] is None:
            changes.pop(key)

    if "email" in changes:
        email = str(changes["email"]).lower()
        other = user_controller.get_by_email(db, email)
        if other and other.id != user.id:
            raise UserAlreadyExistsError()
        changes["email"] = email

    loses_admin = (
        user.role == "admin"
        and user.is_active
        and (changes.get("role", "admin") != "admin" or changes.get("is_active", True) is False)
    )
    if loses_admin:
        if user.id == actor.id:
            raise AppException(
                400, "Anda tidak dapat menonaktifkan atau menurunkan peran akun Anda sendiri."
            )
        if user_controller.count_active_admins(db) <= 1:
            raise AppException(400, "Minimal harus ada satu Admin aktif.")

    password = changes.pop("password", None)
    if password:
        changes["hashed_password"] = hash_password(password)

    if not changes:
        return user
    return user_controller.update(db, user, changes)
