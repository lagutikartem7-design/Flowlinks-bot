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


def test_history_shows_only_observed_changes_and_escapes_html():
    history = [
        {'username': 'newname', 'first_name': '<New>', 'created_at': '2026-12-07'},
        {'username': 'newname', 'first_name': '<New>', 'created_at': '2026-12-06'},
        {'username': 'oldname', 'first_name': 'Old', 'created_at': '2026-12-05'},
    ]
    text = format_history(history)
    assert 'oldname → newname' in text
    assert 'Old → &lt;New&gt;' in text
    assert '2026-12-06' in text
    assert '2026-12-07' not in text
    assert 'не проверяет профиль автоматически' in text
