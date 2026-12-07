from __future__ import annotations

from telethon import functions, types
from telethon.tl.types import (
    UserStatusLastMonth,
    UserStatusLastWeek,
    UserStatusOffline,
    UserStatusOnline,
    UserStatusRecently,
)

from app.osint.client import OSINTClient


def _parse_status(user) -> str:
    status = getattr(user, "status", None)
    if status is None:
        return "неизвестен"
    if isinstance(status, UserStatusOnline):
        return "🟢 онлайн"
    if isinstance(status, UserStatusOffline):
        return f"⚪ был(а) {status.was_online}"
    if isinstance(status, UserStatusRecently):
        return "🕐 недавно был(а)"
    if isinstance(status, UserStatusLastWeek):
        return "📅 был(а) на этой неделе"
    if isinstance(status, UserStatusLastMonth):
        return "📅 был(а) в этом месяце"
    return "неизвестен"


async def get_profile(osint: OSINTClient, target: str) -> dict | None:
    """
    Резолвит username/ID в публичный профиль через MTProto.
    Номера телефонов не отображаются: доступ сессии не означает публичность.
    """
    client = await osint.connect()
    if client is None:
        return None

    try:
        entity = await client.get_entity(int(target) if target.isdigit() else target)
    except Exception:
        return {"error": "Не удалось найти профиль или получить к нему доступ. Для ID профиль должен быть известен этой сессии."}

    # Только юзеры, не каналы/группы
    if not isinstance(entity, types.User):
        return {"error": "Это не юзер, а канал/группа/бот."}

    # Полный профиль (био и количество общих чатов, если доступно)
    common_chats_count = None
    try:
        full = await client(functions.users.GetFullUserRequest(entity))
        bio = getattr(full.full_user, "about", "") or ""
        common_chats_count = getattr(full.full_user, "common_chats_count", None)
    except Exception:
        bio = ""

    # Фото
    photo_bytes = b""
    try:
        photos = await client.get_profile_photos(entity, limit=1)
        if photos:
            photo_bytes = await client.download_media(photos[0], file=b"") or b""
    except Exception:
        pass

    phone = ""  # MTProto может раскрывать номер из личных контактов; не распространяем его.
    # Нормализуем: Telethon отдаёт без +, добавляем для красоты если есть
    if phone and not phone.startswith("+"):
        phone = f"+{phone}"

    return {
        "user_id": entity.id,
        "username": getattr(entity, "username", "") or "",
        "first_name": getattr(entity, "first_name", "") or "",
        "last_name": getattr(entity, "last_name", "") or "",
        "bio": bio,
        "phone": phone,  # пусто, если скрыт — так и должно быть
        "common_chats_count": common_chats_count,
        "verified": bool(getattr(entity, "verified", False)),
        "premium": bool(getattr(entity, "premium", False)),
        "bot": bool(getattr(entity, "bot", False)),
        "scam": bool(getattr(entity, "scam", False)),
        "fake": bool(getattr(entity, "fake", False)),
        "status": _parse_status(entity),
        "photo_bytes": photo_bytes,
    }
