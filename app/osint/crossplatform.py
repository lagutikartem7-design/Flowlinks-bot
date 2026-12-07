from __future__ import annotations

import httpx

# Лёгкий кросс-поиск: проверяем, занят ли username на популярных сайтах.
# Это не полный Sherlock (700+ сайтов), а быстрый MVP-слой.
# Полный Sherlock подключается как опциональная зависимость.
SITES = [
    ("GitHub", "https://github.com/{u}"),
    ("Reddit", "https://www.reddit.com/user/{u}"),
    ("Instagram", "https://www.instagram.com/{u}/"),
    ("TikTok", "https://www.tiktok.com/@{u}"),
    ("X (Twitter)", "https://x.com/{u}"),
    ("YouTube", "https://www.youtube.com/@{u}"),
    ("Twitch", "https://www.twitch.tv/{u}"),
    ("VK", "https://vk.com/{u}"),
]


async def check_username(username: str) -> list[dict]:
    results: list[dict] = []
    async with httpx.AsyncClient(timeout=5, follow_redirects=True) as client:
        for name, template in SITES:
            url = template.format(u=username)
            try:
                r = await client.head(url)
                # 200/301/302 = вероятно занят, 404 = свободен
                exists = r.status_code in (200, 301, 302, 307, 308)
                results.append({"site": name, "url": url, "exists": exists})
            except Exception:
                results.append({"site": name, "url": url, "exists": None})
    return results
