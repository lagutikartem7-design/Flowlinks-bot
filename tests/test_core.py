from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from telethon import functions, types

from app.bot import allowed
from app.config import settings
from app.db import Database
from app.osint.gifts import get_gifts
from app.osint.profile import get_profile
from app.osint.resolver import parse_target


def test_allowlist(monkeypatch):
    monkeypatch.setattr(settings, "allowed_user_ids", "123, 456")
    assert allowed(123, "private")
    assert not allowed(123, "group")
    assert not allowed(789, "private")
    monkeypatch.setattr(settings, "allowed_user_ids", "")
    assert not allowed(123, "private")


def test_links_are_not_extracted_from_untrusted_text():
    assert parse_target("https://evil.example/t.me/durov")["kind"] == "invalid"
    assert parse_target("t.me/durov/123")["value"] == "durov"


@pytest.mark.asyncio
async def test_snapshot_history(tmp_path):
    db = Database(tmp_path / "test.db")
    await db.init()
    await db.save_snapshot({"user_id": 123, "username": "old_name"})
    await db.save_snapshot({"user_id": 123, "username": "new_name"})
    history = await db.get_history(123)
    assert [h["username"] for h in history] == ["new_name", "old_name"]


@pytest.mark.asyncio
async def test_profile_uses_full_user_and_does_not_expose_contacts():
    user = types.User(id=123, first_name="A", username="test_name", phone="123456")
    class Client:
        get_entity = AsyncMock(return_value=user)
        get_profile_photos = AsyncMock(return_value=[])
        async def __call__(self, request):
            assert isinstance(request, functions.users.GetFullUserRequest)
            return SimpleNamespace(full_user=SimpleNamespace(about="A bio", common_chats_count=2))
    class Wrapper:
        async def connect(self):
            return Client()
    profile = await get_profile(Wrapper(), "test_name")
    assert profile["bio"] == "A bio"
    assert profile["common_chats_count"] == 2
    assert not profile["phone"]


@pytest.mark.asyncio
async def test_gifts_uses_current_request_signature():
    class Client:
        get_input_entity = AsyncMock(return_value=types.InputPeerUser(123, 456))
        async def __call__(self, request):
            assert isinstance(request, functions.payments.GetSavedStarGiftsRequest)
            assert request.peer.user_id == 123
            return SimpleNamespace(gifts=[SimpleNamespace(gift=SimpleNamespace(id=1, title="Rose", stars=10))])
    class Wrapper:
        async def connect(self):
            return Client()
    result = await get_gifts(Wrapper(), 123)
    assert result["gifts"][0]["title"] == "Rose"

@pytest.mark.asyncio
async def test_gift_link_and_visible_sender():
    class Client:
        get_input_entity = AsyncMock(return_value=types.InputPeerUser(123, 456))
        async def __call__(self, request):
            sender = types.User(id=22, username="sender_name")
            gifts = [SimpleNamespace(gift=SimpleNamespace(title="Rose", slug="Rose-123"), from_id=types.PeerUser(22), name_hidden=False),
                     SimpleNamespace(gift=SimpleNamespace(title="Other", slug="evil/slug"), from_id=types.PeerUser(22), name_hidden=True)]
            return SimpleNamespace(gifts=gifts, users=[sender], count=2, next_offset=None)
    class Wrapper:
        async def connect(self):
            return Client()
    result = await get_gifts(Wrapper(), 123)
    assert result["gifts"][0]["url"] == "https://t.me/nft/Rose-123"
    assert result["gifts"][0]["sender"] == "@sender_name"
    assert result["gifts"][1]["url"] is None
    assert result["gifts"][1]["sender"] is None
