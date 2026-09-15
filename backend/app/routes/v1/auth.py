from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm

from app.routes.deps import DbSession
from app.schemas.token import Token
from app.schemas.user import UserCreate, UserRead
from app.services.auth import authenticate_user, register_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=201)
def register(db: DbSession, user_in: UserCreate) -> UserRead:
    return register_user(db, user_in)


@router.post("/login", response_model=Token)
def login(db: DbSession, form_data: Annotated[OAuth2PasswordRequestForm, Depends()]) -> Token:
    return authenticate_user(db, form_data.username, form_data.password)
