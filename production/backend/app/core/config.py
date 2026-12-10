from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    app_name: str = "Chatrix Academic AI API"
    database_url: str = ""
    # Empty = single-instance in-memory rate limits/stream flags; set for multi-instance.
    redis_url: str = ""
    jwt_secret: str = "dev-insecure-secret-change-in-production"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7
    # Comma-separated allowed origins. Production compose sets this to the chat domain.
    cors_origins: str = "http://localhost:3000"
    # Public frontend origin used for post-OAuth redirects. Required when Google OAuth is enabled.
    frontend_url: str = ""
    google_client_id: str = ""
    google_client_secret: str = ""
    # Empty = derive from the incoming request URL.
    google_redirect_uri: str = ""
    # Empty = Neon Auth disabled; set both to enable the neon-exchange flow.
    neon_auth_base_url: str = ""
    neon_auth_jwks_url: str = ""
    daily_hosted_limit: int = 30

    groq_api_key: str = ""
    gemini_api_key: str = ""
    cerebras_api_key: str = ""
    openrouter_api_key: str = ""
    mistral_api_key: str = ""
    nvidia_api_key: str = ""
    hf_token: str = ""
    cohere_api_key: str = ""
    zhipu_api_key: str = ""
    opencode_api_key: str = ""
    requesty_api_key: str = ""
    sealion_api_key: str = ""
    navy_api_key: str = ""
    longcat_api_key: str = ""
    orcarouter_api_key: str = ""
    cloudflare_api_key: str = ""
    cloudflare_account_id: str = ""
    tavily_api_key: str = ""
    brave_api_key: str = ""

    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
