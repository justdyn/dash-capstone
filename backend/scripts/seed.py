"""Seed admin user from env (idempotent)."""

from app.core.config import settings
from app.core.database import SessionLocal
from app.controllers.user import user_controller
from app.schemas.user import UserCreate


def main() -> None:
    db = SessionLocal()
    try:
        existing = user_controller.get_by_email(db, settings.seed_email)
        if existing:
            print(f"Seed skipped: {settings.seed_email} already exists")
            return
        user = user_controller.create(
            db,
            UserCreate(
                email=settings.seed_email,
                password=settings.seed_password,
                full_name=settings.seed_full_name,
                role="admin",
            ),
        )
        print(f"Seeded admin: {user.email} ({user.id})")
    finally:
        db.close()


if __name__ == "__main__":
    main()
