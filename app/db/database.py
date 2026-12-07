from __future__ import annotations

import hashlib
import json
from pathlib import Path

import aiosqlite


SCHEMA = """
CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    username TEXT,
    first_name TEXT,
    last_name TEXT,
    bio TEXT,
    photo_hash TEXT,
    status TEXT,
    raw_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_snapshots_user ON snapshots(user_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_username ON snapshots(username);

CREATE TABLE IF NOT EXISTS tracked (
    user_id INTEGER PRIMARY KEY,
    username TEXT,
    chat_id INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
"""


class Database:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.path.parent.mkdir(parents=True, exist_ok=True)

    async def init(self) -> None:
        async with aiosqlite.connect(str(self.path)) as db:
            await db.executescript(SCHEMA)
            await db.commit()

    async def save_snapshot(self, profile: dict) -> None:
        photo = profile.get("photo_bytes") or b""
        photo_hash = hashlib.sha256(photo).hexdigest()[:16] if photo else ""
        raw = json.dumps(
            {k: v for k, v in profile.items() if k != "photo_bytes"},
            ensure_ascii=False,
            default=str,
        )
        async with aiosqlite.connect(str(self.path)) as db:
            await db.execute(
                """INSERT INTO snapshots
                   (user_id, username, first_name, last_name, bio, photo_hash, status, raw_json)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    profile.get("user_id"),
                    profile.get("username"),
                    profile.get("first_name"),
                    profile.get("last_name"),
                    profile.get("bio"),
                    photo_hash,
                    profile.get("status"),
                    raw,
                ),
            )
            await db.commit()

    async def get_history(self, user_id: int, limit: int = 20) -> list[dict]:
        async with aiosqlite.connect(str(self.path)) as db:
            db.row_factory = aiosqlite.Row
            cur = await db.execute(
                """SELECT user_id, username, first_name, last_name, bio, photo_hash, status, created_at
                   FROM snapshots WHERE user_id = ? ORDER BY id DESC LIMIT ?""",
                (user_id, limit),
            )
            rows = await cur.fetchall()
            return [dict(r) for r in rows]

    async def add_tracked(self, user_id: int, username: str | None, chat_id: int) -> None:
        async with aiosqlite.connect(str(self.path)) as db:
            await db.execute(
                "INSERT OR REPLACE INTO tracked (user_id, username, chat_id) VALUES (?, ?, ?)",
                (user_id, username, chat_id),
            )
            await db.commit()

    async def get_tracked(self, chat_id: int) -> list[dict]:
        async with aiosqlite.connect(str(self.path)) as db:
            db.row_factory = aiosqlite.Row
            cur = await db.execute(
                "SELECT user_id, username FROM tracked WHERE chat_id = ?", (chat_id,)
            )
            rows = await cur.fetchall()
            return [dict(r) for r in rows]
