from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: str = "development"
    app_name: str = "Chatrix Academic AI API"
    database_url: str = ""
    jwt_secret: str = "dev-insecure-secret-change-in-production"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7
    cors_origins: str = "http://localhost:3000,https://chatrix-ai-app.vercel.app"
    frontend_url: str = "https://chatrix-ai-app.vercel.app"
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "https://chatrix-academic-api.vercel.app/api/v1/auth/google/callback"
    neon_auth_base_url: str = "https://ep-raspy-voice-bi1o63s2.neonauth.c-5.ap-southeast-1.aws.neon.tech/chatrix/auth"
    neon_auth_jwks_url: str = "https://ep-raspy-voice-bi1o63s2.neonauth.c-5.ap-southeast-1.aws.neon.tech/chatrix/auth/.well-known/jwks.json"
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

    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
