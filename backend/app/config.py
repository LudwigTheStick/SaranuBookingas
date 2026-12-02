from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./sharanrent.db"
    jwt_secret_key: str = "change-this-to-a-long-random-string"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    session_expire_minutes: int = 60 * 24  # 24 hours
    cookie_secure: bool = False  # Set True behind HTTPS in production

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
