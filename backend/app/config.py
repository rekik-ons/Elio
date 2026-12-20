from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Elio"
    version: str = "0.1.0"
    database_url: str = "postgresql+psycopg://elio:change-me@localhost:5432/elio"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "change-me"


settings = Settings()
