from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DB_HOST: str = "mysql"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str = "sipinat_root_2026"
    DB_NAME: str = "db_sipinat_v2"
    DATABASE_URL: str | None = None

    SESSION_SECRET: str = "sipinat-tekom-unm-2026-dev-secret-change-in-prod"
    SESSION_TTL_DAYS: int = 7
    COOKIE_SECURE: bool = False
    PUBLIC_ORIGIN: str = "http://localhost:3000"
    MAX_BODY_BYTES: int = 9437184  # 9 MB
    LOGIN_RATE_LIMIT: int = 10
    LOGIN_RATE_WINDOW_SECONDS: int = 300
    REGISTER_ACCESS_KEY: str = ""
    ADMIN_DEFAULT_EMAIL: str = "admin@tekom.unm.ac.id"
    ADMIN_DEFAULT_PASSWORD: str = "admin-tekom-2026"
    ADMIN_DEFAULT_NAME: str = "Administrator Prodi TEKOM"

    @property
    def db_host(self) -> str:
        return self.DB_HOST

    @property
    def db_port(self) -> int:
        return self.DB_PORT

    @property
    def db_user(self) -> str:
        return self.DB_USER

    @property
    def db_password(self) -> str:
        return self.DB_PASSWORD

    @property
    def db_name(self) -> str:
        return self.DB_NAME

    @property
    def session_secret(self) -> str:
        return self.SESSION_SECRET

    @property
    def session_ttl_days(self) -> int:
        return self.SESSION_TTL_DAYS

    @property
    def cookie_secure(self) -> bool:
        return self.COOKIE_SECURE

    @property
    def public_origin(self) -> str:
        return self.PUBLIC_ORIGIN

    @property
    def max_body_bytes(self) -> int:
        return self.MAX_BODY_BYTES

    @property
    def login_rate_limit(self) -> int:
        return self.LOGIN_RATE_LIMIT

    @property
    def login_rate_window_seconds(self) -> int:
        return self.LOGIN_RATE_WINDOW_SECONDS

    @property
    def register_access_key(self) -> str:
        return self.REGISTER_ACCESS_KEY

    @property
    def admin_default_email(self) -> str:
        return self.ADMIN_DEFAULT_EMAIL

    @property
    def admin_default_password(self) -> str:
        return self.ADMIN_DEFAULT_PASSWORD

    @property
    def admin_default_name(self) -> str:
        return self.ADMIN_DEFAULT_NAME

    @property
    def database_url(self) -> str:
        if self.DATABASE_URL:
            return self.DATABASE_URL
        return URL.create(
            "mysql+pymysql",
            username=self.DB_USER,
            password=self.DB_PASSWORD,
            host=self.DB_HOST,
            port=self.DB_PORT,
            database=self.DB_NAME,
            query={"charset": "utf8mb4"},
        ).render_as_string(hide_password=False)


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
