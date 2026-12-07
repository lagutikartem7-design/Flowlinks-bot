from __future__ import annotations

import asyncio
import html
import sys

from aiogram import Bot, Dispatcher, F
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.filters import CommandStart
from aiogram.types import BufferedInputFile, InlineKeyboardButton, InlineKeyboardMarkup, Message
from loguru import logger

from app.config import settings
from app.db import Database
from app.osint.client import OSINTClient
from app.osint.formatter import format_card, format_history, format_username_links
from app.osint.gifts import get_gifts
from app.osint.profile import get_profile
from app.osint.resolver import parse_target


dp = Dispatcher()
osint = OSINTClient()
db = Database(settings.db_path)
# Связь кнопок с запросом конкретного пользователя, не с последним запросом.
results: dict[tuple[int, int], str] = {}


def allowed(user_id: int, chat_type: str) -> bool:
    return chat_type == "private" and str(user_id) in {
        x.strip() for x in settings.allowed_user_ids.split(",") if x.strip().isdigit()
    }


def keyboard(user_id: int) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="🎁 Подарки", callback_data=f"gifts:{user_id}"),
        InlineKeyboardButton(text="🕘 История", callback_data=f"history:{user_id}"),
    ], [InlineKeyboardButton(text="🌐 Проверить ник", callback_data=f"links:{user_id}")]])


@dp.message(CommandStart())
async def start(message: Message) -> None:
    if not allowed(message.from_user.id, message.chat.type):
        return
    await message.answer(
        "🕵️ <b>FlowLinks OSINT PRO</b>\n\n"
        "Отправьте @username, ссылку t.me или числовой ID. Покажу доступный "
        "профиль и историю, накопленную при ваших запросах.\n\n"
        "<i>Доступность зависит от настроек приватности Telegram. "
        "Скрытые сведения и телефонные номера не извлекаются.</i>"
    )


@dp.message(F.text)
async def lookup(message: Message) -> None:
    if not allowed(message.from_user.id, message.chat.type) or message.text.startswith("/"):
        return
    parsed = parse_target(message.text)
    if parsed["kind"] == "invalid":
        await message.answer("❌ Отправьте @username, ID или ссылку t.me/username.")
        return
    status = await message.answer("🔍 Ищу профиль…")
    try:
        profile = await get_profile(osint, parsed["value"])
        if not profile:
            await status.edit_text("⚠️ Telegram-сессия не настроена или не авторизована.")
            return
        if "error" in profile:
            await status.edit_text("❌ " + html.escape(profile["error"]))
            return
        await db.save_snapshot(profile)
        history = await db.get_history(profile["user_id"])
        results[(message.from_user.id, profile["user_id"])] = profile.get("username") or ""
        await status.edit_text(format_card(profile, history=history), reply_markup=keyboard(profile["user_id"]))
        if profile.get("photo_bytes"):
            await message.answer_photo(BufferedInputFile(profile["photo_bytes"], filename="avatar.jpg"))
    except Exception:
        logger.exception("Ошибка при получении профиля")
        await status.edit_text("⚠️ Не удалось получить данные. Попробуйте позже.")


@dp.callback_query(F.data.regexp(r"^(gifts|history|links):\d+$"))
async def details(callback) -> None:
    if not callback.message or not allowed(callback.from_user.id, callback.message.chat.type):
        await callback.answer("Нет доступа", show_alert=True)
        return
    action, raw_id = callback.data.split(":")
    user_id = int(raw_id)
    if (callback.from_user.id, user_id) not in results:
        await callback.answer("Повторите поиск профиля", show_alert=True)
        return
    await callback.answer()
    if action == "history":
        await callback.message.answer(format_history(await db.get_history(user_id)))
    elif action == "links":
        await callback.message.answer(format_username_links(results[(callback.from_user.id, user_id)]))
    else:
        gifts = await get_gifts(osint, user_id)
        lines = ["🎁 <b>Подарки в профиле</b>"]
        shown = gifts.get("gifts", [])[:15]
        for gift in shown:
            title = html.escape(str(gift.get("title") or "Подарок")[:120])
            url = gift.get("url")
            line = f'• <a href="{html.escape(url, quote=True)}">{title}</a>' if url else "• " + title
            if gift.get("sender"):
                line += " — от " + html.escape(gift["sender"])
            lines.append(line)
        if not shown:
            lines.append(html.escape(gifts.get("note") or "Нет подарков, доступных этой сессии."))
        elif len(gifts.get("gifts", [])) > len(shown) or gifts.get("has_more"):
            lines.append("Показаны первые 15; полный список здесь не загружается.")
        lines.append("\n<i>Это доступные подарки профиля, не история отправленных подарков.</i>")
        await callback.message.answer("\n".join(lines))


async def main() -> None:
    if not settings.bot_configured or not settings.telethon_configured or not settings.allowed_user_ids.strip():
        logger.error("Заполните BOT_TOKEN, API_ID, API_HASH и ALLOWED_USER_IDS в .env")
        sys.exit(1)
    await db.init()
    client = await osint.connect()
    if client is None or not await client.is_user_authorized():
        await osint.disconnect()
        logger.error("Сначала авторизуйте сессию: python -m scripts.auth")
        sys.exit(1)
    bot = Bot(token=settings.bot_token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    try:
        logger.info("Бот запускается")
        await dp.start_polling(bot)
    finally:
        await osint.disconnect()
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
