from sqlalchemy.orm import Session

from app.controllers.user import user_controller
from app.core.config import settings
from app.core.security import create_access_token, verify_password
from app.exceptions import (
    InvalidCredentialsError,
    RegistrationDisabledError,
    UserAlreadyExistsError,
)
from app.models.user import User
from app.schemas.token import Token
from app.schemas.user import UserCreate


def register_user(db: Session, user_in: UserCreate) -> User:
    # Public register is a local-dev convenience only (seed creates the admin).
    if settings.environment != "development":
        raise RegistrationDisabledError()
    if user_controller.get_by_email(db, user_in.email):
        raise UserAlreadyExistsError()
    # Never honor client-supplied role — always viewer.
    safe = user_in.model_copy(update={"role": "viewer"})
    return user_controller.create(db, safe)


def authenticate_user(db: Session, email: str, password: str) -> Token:
    user = user_controller.get_by_email(db, email)
    if not user or not user.is_active or not verify_password(password, user.hashed_password):
        raise InvalidCredentialsError()
    token = create_access_token(subject=str(user.id))
    return Token(access_token=token)
