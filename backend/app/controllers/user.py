from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.controllers.base import ControllerBase
from app.core.security import hash_password
from app.models.user import User
from app.schemas.user import UserCreate


class UserController(ControllerBase[User, UserCreate]):
    def get_by_email(self, db: Session, email: str) -> User | None:
        return db.query(User).filter(func.lower(User.email) == email.lower()).first()

    def list_filtered(
        self,
        db: Session,
        q: str | None = None,
        role: str | None = None,
        is_active: bool | None = None,
    ) -> list[User]:
        query = db.query(User)
        if q:
            like = f"%{q.lower()}%"
            query = query.filter(
                or_(func.lower(User.email).like(like), func.lower(User.full_name).like(like))
            )
        if role:
            query = query.filter(User.role == role)
        if is_active is not None:
            query = query.filter(User.is_active == is_active)
        return query.order_by(User.created_at.desc()).all()

    def count_active_admins(self, db: Session) -> int:
        return db.query(User).filter(User.role == "admin", User.is_active.is_(True)).count()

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

    def update(self, db: Session, user: User, fields: dict) -> User:
        for key, value in fields.items():
            setattr(user, key, value)
        db.commit()
        db.refresh(user)
        return user


user_controller = UserController(User)
