from __future__ import annotations

from loguru import logger
from telethon import TelegramClient

from app.config import settings


class OSINTClient:
    """Обёртка над Telethon. Один клиент на процесс (MVP)."""

    def __init__(self) -> None:
        self._client: TelegramClient | None = None

    @property
    def configured(self) -> bool:
        return settings.telethon_configured

    async def connect(self) -> TelegramClient | None:
        if not self.configured:
            logger.warning("Telethon не настроен: нет API_ID/API_HASH в .env")
            return None
        if self._client is not None:
            return self._client

        proxy = None
        if settings.proxy_addr and settings.proxy_port:
            proxy = (
                "socks5",
                settings.proxy_addr,
                settings.proxy_port,
                True,
                settings.proxy_username or None,
                settings.proxy_password or None,
            )

        self._client = TelegramClient(
            settings.session_name,
            settings.api_id,
            settings.api_hash,
            proxy=proxy,
        )
        await self._client.connect()
        if not await self._client.is_user_authorized():
            logger.warning(
                "Telethon-сессия не авторизована. Запусти scripts/auth.py один раз "
                "и введи код из Telegram."
            )
        else:
            logger.info("Telethon подключён")
        return self._client

    async def disconnect(self) -> None:
        if self._client:
            await self._client.disconnect()
            self._client = None

    @property
    def client(self) -> TelegramClient | None:
        return self._client
