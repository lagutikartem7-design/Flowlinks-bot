from app.osint.formatter import format_card, format_history


def test_card_contains_username():
    profile = {
        "user_id": 123,
        "username": "durov",
        "first_name": "Pavel",
        "last_name": "Durov",
        "bio": "test",
        "phone": "",
        "premium": True,
        "status": "🟢 онлайн",
        "photo_bytes": b"",
    }
    text = format_card(profile, {"gifts": []}, [])
    assert "@durov" in text
    assert "123" in text
    assert "не отображается" in text


def test_history_empty():
    assert "Истории пока нет" in format_history([])


def test_links_are_only_candidates():
    from app.osint.formatter import format_username_links
    text = format_username_links('test_user')
    assert 'https://github.com/test_user' in text
    assert 'не проверены' in text
    assert 'нет подходящего username' in format_username_links('bad/username')
