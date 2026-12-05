from typing import Annotated
from uuid import UUID

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.orm import Session

from app.controllers.user import user_controller
from app.core.database import get_db
from app.core.security import decode_access_token
from app.exceptions import ForbiddenError, InvalidCredentialsError
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(db: DbSession, token: Annotated[str, Depends(oauth2_scheme)]) -> User:
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        if not user_id:
            raise InvalidCredentialsError()
        uid = UUID(str(user_id))
    except (JWTError, ValueError, TypeError):
        raise InvalidCredentialsError() from None

    user = user_controller.get(db, uid)
    if not user or not user.is_active:
        raise InvalidCredentialsError()
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_current_admin(user: CurrentUser) -> User:
    # US-02: hak akses ditegakkan di server, bukan hanya disembunyikan di UI.
    if user.role != "admin":
        raise ForbiddenError("Hanya Admin yang dapat mengelola pengguna.")
    return user


AdminUser = Annotated[User, Depends(get_current_admin)]
