from __future__ import annotations

import html
import re


def _esc(s: str) -> str:
    return html.escape(s or "")


def format_card(profile: dict, gifts: dict | None = None, history: list[dict] | None = None) -> str:
    username = profile.get("username") or ""
    first = profile.get("first_name") or ""
    last = profile.get("last_name") or ""
    full_name = f"{first} {last}".strip() or "—"
    user_id = profile.get("user_id", "—")
    bio = profile.get("bio") or "—"
    phone = profile.get("phone") or "не отображается"
    status = profile.get("status") or "—"
    premium = "⭐ Premium" if profile.get("premium") else "—"
    flags = []
    if profile.get("verified"):
        flags.append("✅ VERIFIED")
    if profile.get("scam"):
        flags.append("🚨 SCAM")
    if profile.get("fake"):
        flags.append("🎭 FAKE")
    if profile.get("bot"):
        flags.append("🤖 BOT")
    flags_str = " ".join(flags) if flags else "—"

    lines = [
        "🕵️ <b>OSINT PRO — карточка</b>",
        "",
        f"👤 <b>Имя профиля: {_esc(full_name)}</b> {flags_str}",
        f"Имя: {_esc(first or 'не указано')}",
        f"Фамилия: {_esc(last or 'не указана')}",
        f"🔗 @{_esc(username)}" if username else "🔗 <i>без username</i>",
        f"🆔 <code>{user_id}</code>",
        f"📱 Телефон: <code>{_esc(phone)}</code>",
        f"⭐ Premium: {_esc(premium)}",
        f"🕐 Статус: {_esc(status)}",
        f"📝 Био: {_esc(bio)}",
    ]

    if profile.get("common_chats_count") is not None:
        lines.append(f"👥 Общих чатов с аккаунтом поиска: {int(profile['common_chats_count'])}")

    if gifts and gifts.get("gifts"):
        lines.append("")
        lines.append(f"🎁 <b>Подарки (публичные): {gifts.get('count', len(gifts['gifts']))}</b>")
        for g in gifts["gifts"][:10]:
            title = _esc(str(g.get("title", "Подарок")))
            stars = g.get("stars")
            stars_str = f" — {stars} ⭐" if stars else ""
            lines.append(f"• {title}{stars_str}")
    elif gifts and gifts.get("note"):
        lines.append("")
        lines.append(f"🎁 Подарки: <i>{_esc(gifts['note'])}</i>")

    if history:
        # Уникальные старые ники
        old_usernames = []
        seen = set()
        for h in history:
            u = h.get("username") or ""
            if u and u != username and u not in seen:
                seen.add(u)
                old_usernames.append(u)
        if old_usernames:
            lines.append("")
            lines.append("🔄 <b>Старые ники (из истории):</b>")
            for u in old_usernames[:10]:
                lines.append(f"• @{_esc(u)}")

    lines.append("")
    lines.append("<i>Имя профиля может быть вымышленным. Отчество и паспортные ФИО Telegram не подтверждает. Доступность зависит от настроек приватности.</i>")
    return "\n".join(lines)


def format_history(history: list[dict]) -> str:
    if not history:
        return "📭 Истории пока нет. Она появится после поисков этим ботом."
    lines = ["🕘 <b>Замеченные изменения профиля</b>",
             "<i>Только сохранённые при запросах снимки; время обнаружения указано в UTC.</i>", ""]
    labels = (("username", "Ник"), ("first_name", "Имя"), ("last_name", "Фамилия"), ("bio", "Био"))
    changes = 0
    # history is newest first; compare each observation with the one before it.
    for newer, older in zip(history, history[1:]):
        parts = []
        for key, label in labels:
            new_value = newer.get(key) or ""
            old_value = older.get(key) or ""
            if new_value != old_value:
                def display(value):
                    value = str(value).replace("\n", " ")[:100] if value else "—"
                    return _esc(value)
                parts.append(f"{label}: {display(old_value)} → {display(new_value)}")
        if parts:
            date = _esc(str(newer.get("created_at") or "—"))
            lines.append(f"• <code>{date}</code> — " + "; ".join(parts))
            changes += 1
            if changes >= 5:
                break
    if not changes:
        lines.append("Изменений среди сохранённых снимков не замечено.")
    lines.append("\n<i>Бот не знает историю до начала наблюдения и не проверяет профиль автоматически.</i>")
    return "\n".join(lines)


def format_crossplatform(results: list[dict]) -> str:
    lines = ["🌐 <b>Тот же ник на других сайтах</b>", ""]
    for r in results:
        mark = "✅" if r.get("exists") else ("❓" if r.get("exists") is None else "⬜")
        lines.append(f"{mark} { _esc(r['site'])} — <a href=\"{_esc(r['url'])}\">открыть</a>")
    lines.append("")
    lines.append("<i>✅ = вероятно занят, ⬜ = свободен/не найден</i>")
    return "\n".join(lines)


def format_username_links(username: str) -> str:
    if not re.fullmatch(r"[A-Za-z0-9_]{5,32}", username or ""):
        return "🌐 У профиля нет подходящего username для проверки."
    templates = [("GitHub", "https://github.com/{}"),
                 ("Reddit", "https://www.reddit.com/user/{}/"),
                 ("TikTok", "https://www.tiktok.com/@{}"),
                 ("Instagram", "https://www.instagram.com/{}/"),
                 ("YouTube", "https://www.youtube.com/@{}")]
    lines = ["🌐 <b>Проверка такого же ника</b>", ""]
    for name, template in templates:
        url = template.format(username)
        lines.append(f'• <a href="{html.escape(url, quote=True)}">{name}</a>')
    lines.append("\n<i>Ссылки не проверены: профиль может не существовать. Одинаковый ник не подтверждает личность.</i>")
    return "\n".join(lines)
