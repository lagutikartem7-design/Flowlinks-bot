from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    bot_token: str = ""
    api_id: int = 0
    api_hash: str = ""
    session_name: str = "osint_session"
    allowed_user_ids: str = ""
    database_path: str = "data/flowlinks.db"
    cache_ttl: int = 3600
    log_level: str = "INFO"

    # proxy (optional)
    proxy_addr: str = ""
    proxy_port: int = 0
    proxy_username: str = ""
    proxy_password: str = ""

    @property
    def telethon_configured(self) -> bool:
        return bool(self.api_id and self.api_hash)

    @property
    def bot_configured(self) -> bool:
        return bool(self.bot_token and ":" in self.bot_token)

    @property
    def db_path(self) -> Path:
        return Path(self.database_path)


settings = Settings()
