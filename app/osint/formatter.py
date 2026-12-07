from __future__ import annotations

import html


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
        f"👤 <b>{_esc(full_name)}</b> {flags_str}",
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
    lines.append("<i>Доступность полей зависит от настроек приватности Telegram.</i>")
    return "\n".join(lines)


def format_history(history: list[dict]) -> str:
    if not history:
        return "📭 Истории пока нет. Сделай повторный пробив позже — бот сохранит снапшот."
    lines = ["🕘 <b>История профиля</b>", ""]
    for h in history[:15]:
        lines.append(
            f"• <code>{_esc(str(h.get('created_at', '')))}</code> — "
            f"@{_esc(h.get('username') or '—')} | {_esc(h.get('first_name') or '')} "
            f"{_esc(h.get('last_name') or '')}"
        )
    return "\n".join(lines)


def format_crossplatform(results: list[dict]) -> str:
    lines = ["🌐 <b>Тот же ник на других сайтах</b>", ""]
    for r in results:
        mark = "✅" if r.get("exists") else ("❓" if r.get("exists") is None else "⬜")
        lines.append(f"{mark} { _esc(r['site'])} — <a href=\"{_esc(r['url'])}\">открыть</a>")
    lines.append("")
    lines.append("<i>✅ = вероятно занят, ⬜ = свободен/не найден</i>")
    return "\n".join(lines)
