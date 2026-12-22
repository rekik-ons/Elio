from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Lit backend/.env ; les variables d'environnement restent prioritaires
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore", env_ignore_empty=True)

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
    # Fournisseur IA : "mock" (démo, sans clé) ou "openai_compat" (OpenAI, Gemini, OpenRouter, Ollama…)
    ai_provider: str = "mock"
    ai_base_url: str = "https://api.openai.com/v1"
    ai_api_key: str = ""
    ai_model: str = ""
    ai_timeout_seconds: float = 60.0
    mock_delay_seconds: float = 0.03
    ai_include_usage: bool = True            # demande au fournisseur le décompte réel des tokens
    ai_price_in_per_mtok: float | None = None   # tarif par million de tokens ; sans tarif, le coût reste inconnu
    ai_price_out_per_mtok: float | None = None
    # Quotas par jour (UTC) selon le plan
    quota_free_daily_messages: int = 50
    quota_free_daily_tokens: int = 100_000
    quota_premium_daily_messages: int = 1000
    quota_premium_daily_tokens: int = 2_000_000
    quota_warning_ratio: float = 0.8


settings = Settings()
