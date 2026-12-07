from __future__ import annotations

import re

_USERNAME_RE = re.compile(r"^@?([a-zA-Z0-9_]{5,32})$")
_LINK_RE = re.compile(r"(?:https?://)?(?:t\.me|telegram\.me|telegram\.dog)/@?([a-zA-Z0-9_]{5,32})(?:/\d+)?/?")
_ID_RE = re.compile(r"^\d{5,15}$")


def parse_target(raw: str) -> dict:
    """
    Парсит ввод юзера: @username, t.me/username, ID, ссылка на сообщение.
    Возвращает {"kind": "username"|"id"|"invalid", "value": str}
    """
    text = (raw or "").strip()
    if not text:
        return {"kind": "invalid", "value": ""}

    # ссылка на сообщение t.me/user/123 -> username
    m = _LINK_RE.fullmatch(text)
    if m:
        return {"kind": "username", "value": m.group(1)}

    if _ID_RE.match(text):
        return {"kind": "id", "value": text}

    m = _USERNAME_RE.match(text)
    if m:
        return {"kind": "username", "value": m.group(1)}

    return {"kind": "invalid", "value": text}
