from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    debug: bool = True

    secret_key: str
    access_token_expire_minutes: int = 30
    algorithm: str = "HS256"

    database_url: str

    cors_origins: str = "http://localhost:3000"

    seed_email: str = "admin@example.com"
    seed_password: str = "adminadmin"
    seed_full_name: str = "Admin"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
