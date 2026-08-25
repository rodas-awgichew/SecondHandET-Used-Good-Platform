from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Database
    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@db:5432/secondhand"

    # Auth
    JWT_SECRET: str = "change-me-in-env"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 30
    ENVIRONMENT: str = "development"
    RESEND_API_KEY: str = ""
    # Must be a sender address/domain verified in the Resend account.
    # Leaving this empty deliberately disables email delivery instead of
    # claiming a link was sent when a development-only sender is rejected.
    RESEND_FROM: str = ""

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_SCOPES: str = "openid email profile"

    # Cloudinary
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    # CORS
    FRONTEND_ORIGIN: str = "https://second-hand-et-used-good-platform-hun7lqw17-sadorras-projects.vercel.app"
    CORS_ORIGINS: str = ""

    BACKEND_PUBLIC_URL: str = "https://secondhandet-used-good-platform.onrender.com"


    # Chapa
    CHAPA_SECRET_KEY: str = ""
    CHAPA_BASE_URL: str = "https://api.chapa.co/v1"
    CHAPA_WEBHOOK_SECRET: str = ""
    LISTING_FEE_BASIC: str = "100"
    LISTING_FEE_FEATURED: str = "250"
    FEATURED_DURATION_DAYS: int = 14
    CHAPA_CALLBACK_URL: str = ""
    CHAPA_RETURN_URL: str = "" 
    # Telegram
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_CHANNEL_ID: str = ""
    # Public frontend origin used in links posted outside the local network.
    TELEGRAM_LISTING_BASE_URL: str = ""


settings = Settings()

