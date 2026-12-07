from __future__ import annotations

from loguru import logger

from app.osint.client import OSINTClient


async def get_gifts(osint: OSINTClient, user_id: int) -> dict:
    """
    Публичные подарки профиля через MTProto payments API.
    Для чужих профилей видны только закреплённые/публичные.
    Скрытые подарки Telegram отдаёт только владельцу.
    """
    client = await osint.connect()
    if client is None:
        return {"gifts": [], "note": "Telethon не настроен"}

    try:
        from telethon import functions

        # payments.getSavedStarGifts — подарки профиля
        # В разных версиях Telethon имя может отличаться, поэтому пробуем оба варианта
        result = None
        if hasattr(functions.payments, "GetSavedStarGiftsRequest"):
            result = await client(
                functions.payments.GetSavedStarGiftsRequest(
                    peer=await client.get_input_entity(user_id), offset="", limit=50
                )
            )
        elif hasattr(functions.payments, "GetUserStarGiftsRequest"):
            result = await client(
                functions.payments.GetUserStarGiftsRequest(id=user_id, offset="", limit=50)
            )

        if result is None:
            return {"gifts": [], "note": "API подарков недоступно в этой версии Telethon"}

        gifts = []
        for item in getattr(result, "gifts", []) or []:
            gift = getattr(item, "gift", item)
            gifts.append(
                {
                    "id": getattr(gift, "id", ""),
                    "title": getattr(gift, "title", None) or "Подарок",
                    "stars": getattr(gift, "stars", ""),
                }
            )
        return {"gifts": gifts, "count": len(gifts)}
    except Exception as e:
        logger.debug(f"gifts error: {e}")
        return {"gifts": [], "note": "Не удалось получить подарки (возможно, скрыты)"}
