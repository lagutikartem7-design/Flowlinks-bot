from __future__ import annotations

import re
from loguru import logger
from telethon import functions, types

from app.osint.client import OSINTClient


async def get_gifts(osint: OSINTClient, user_id: int) -> dict:
    """Доступные сессии подарки профиля, не история подарков, отправленных пользователем."""
    client = await osint.connect()
    if client is None:
        return {"gifts": [], "note": "Telegram-сессия недоступна."}
    try:
        peer = await client.get_input_entity(user_id)
        request = functions.payments.GetSavedStarGiftsRequest(peer=peer, offset="", limit=50)
        result = await client(request)
        users = {u.id: u for u in getattr(result, "users", []) if isinstance(u, types.User)}
        gifts = []
        for item in getattr(result, "gifts", []) or []:
            gift = getattr(item, "gift", item)
            slug = getattr(gift, "slug", None)
            url = f"https://t.me/nft/{slug}" if slug and re.fullmatch(r"[A-Za-z0-9_-]{1,128}", slug) else None
            sender = None
            sender_id = getattr(item, "from_id", None)
            if not getattr(item, "name_hidden", False) and isinstance(sender_id, types.PeerUser):
                user = users.get(sender_id.user_id)
                if user and user.username:
                    sender = "@" + user.username
            gifts.append({"title": getattr(gift, "title", None) or "Подарок", "url": url, "sender": sender})
        return {"gifts": gifts, "count": getattr(result, "count", len(gifts)),
                "has_more": bool(getattr(result, "next_offset", None))}
    except Exception as e:
        logger.warning("Не удалось получить подарки: {}", type(e).__name__)
        return {"gifts": [], "note": "Не удалось получить подарки: Telegram не предоставил данные или произошла ошибка. Это не значит, что подарков нет."}
