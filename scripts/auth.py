"""Один раз авторизуй Telethon-сессию.

Запуск: python scripts/auth.py
Введи код из Telegram, когда попросит.
"""
import asyncio
from pathlib import Path

from telethon import TelegramClient

from app.config import settings


async def main() -> None:
    if not settings.telethon_configured:
        print("Сначала заполни API_ID и API_HASH в .env")
        return
    Path(settings.session_name).parent.mkdir(parents=True, exist_ok=True)
    client = TelegramClient(settings.session_name, settings.api_id, settings.api_hash)
    await client.start()
    print("✅ Авторизация готова. Сессия сохранена.")
    await client.disconnect()


if __name__ == "__main__":
    asyncio.run(main())
