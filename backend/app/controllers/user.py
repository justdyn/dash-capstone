from sqlalchemy.orm import Session

from app.controllers.base import ControllerBase
from app.core.security import hash_password
from app.models.user import User
from app.schemas.user import UserCreate


class UserController(ControllerBase[User, UserCreate]):
    def get_by_email(self, db: Session, email: str) -> User | None:
        return db.query(User).filter(User.email == email).first()

    def create(self, db: Session, obj_in: UserCreate) -> User:
        db_obj = User(
            email=obj_in.email,
            full_name=obj_in.full_name,
            hashed_password=hash_password(obj_in.password),
            role=obj_in.role,
        )
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        return db_obj


user_controller = UserController(User)
