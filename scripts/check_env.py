from app.config import settings

print(f"BOT_TOKEN задан: {settings.bot_configured}")
print(f"Telethon настроен: {settings.telethon_configured}")
print(f"Список разрешённых пользователей задан: {bool(settings.allowed_user_ids)}")
print(f"DB: {settings.db_path}")
