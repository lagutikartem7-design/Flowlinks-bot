from app.osint.resolver import parse_target


def test_username():
    assert parse_target("@durov") == {"kind": "username", "value": "durov"}
    assert parse_target("durov") == {"kind": "username", "value": "durov"}


def test_link():
    assert parse_target("https://t.me/durov") == {"kind": "username", "value": "durov"}
    assert parse_target("t.me/durov/123") == {"kind": "username", "value": "durov"}


def test_id():
    assert parse_target("123456789") == {"kind": "id", "value": "123456789"}


def test_invalid():
    assert parse_target("hi")["kind"] == "invalid"
    assert parse_target("")["kind"] == "invalid"
