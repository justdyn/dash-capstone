import uuid

from fastapi import APIRouter, Query

from app.routes.deps import AdminUser, CurrentUser, DbSession
from app.schemas.user import Role, UserAdminCreate, UserRead, UserUpdate
from app.services.users import create_user, get_user, list_users, update_user

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserRead)
def read_current_user(current_user: CurrentUser) -> UserRead:
    return current_user


@router.get("", response_model=list[UserRead])
def get_users(
    db: DbSession,
    admin: AdminUser,
    q: str | None = None,
    role: Role | None = None,
    is_active: bool | None = Query(default=None),
) -> list[UserRead]:
    return list_users(db, q, role, is_active)


@router.post("", response_model=UserRead, status_code=201)
def post_user(db: DbSession, admin: AdminUser, body: UserAdminCreate) -> UserRead:
    return create_user(db, body)


@router.get("/{user_id}", response_model=UserRead)
def get_user_detail(db: DbSession, admin: AdminUser, user_id: uuid.UUID) -> UserRead:
    return get_user(db, user_id)


@router.patch("/{user_id}", response_model=UserRead)
def patch_user(db: DbSession, admin: AdminUser, user_id: uuid.UUID, body: UserUpdate) -> UserRead:
    return update_user(db, admin, user_id, body)
