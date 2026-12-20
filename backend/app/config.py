from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Elio"
    version: str = "0.1.0"
    database_url: str = "postgresql+psycopg://elio:change-me@localhost:5432/elio"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 60
    verify_token_hours: int = 24
    reset_token_minutes: int = 30
    frontend_url: str = "http://localhost:4200"
    cors_origins: list[str] = ["http://localhost:4200"]


settings = Settings()
