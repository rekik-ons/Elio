from sqlalchemy import select

from app.ai.gateway import get_provider
from app.main import app
from app.models import Message

from .test_auth import BASE
from .test_chat import FailingProvider, events, h, new_conv  # noqa: F401  (fixtures)


def say(client, h, cid, text):
    return client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": text})


def listing(client, h, **params):
    return client.get(f"{BASE}/conversations", headers=h, params=params).json()


def test_pinned_conversations_come_first(client, h):
    a, b = new_conv(client, h).json()["id"], new_conv(client, h).json()["id"]
    say(client, h, a, "ancienne")
    say(client, h, b, "récente")
    assert [c["id"] for c in listing(client, h)] == [b, a]
    r = client.patch(f"{BASE}/conversations/{a}", headers=h, json={"pinned": True})
    assert r.json()["pinned"] is True
    assert [c["id"] for c in listing(client, h)] == [a, b]
    client.patch(f"{BASE}/conversations/{a}", headers=h, json={"pinned": False})
    assert [c["id"] for c in listing(client, h)] == [b, a]


def test_list_has_preview_of_last_message(client, h):
    cid = new_conv(client, h).json()["id"]
    assert listing(client, h)[0]["preview"] == ""
    say(client, h, cid, "Bonjour Elio")
    assert listing(client, h)[0]["preview"].startswith("Mode démonstration")    # dernier message = réponse


def test_search_matches_title_and_message_content(client, h):
    a, b = new_conv(client, h).json()["id"], new_conv(client, h).json()["id"]
    say(client, h, a, "Plan de voyage à Lisbonne")
    say(client, h, b, "Bonjour")
    assert [c["id"] for c in listing(client, h, q="lisbonne")] == [a]            # titre, insensible à la casse
    assert {c["id"] for c in listing(client, h, q="démonstration")} == {a, b}     # contenu des réponses
    assert listing(client, h, q="introuvable") == []


def test_search_treats_wildcards_literally(client, h):
    a = new_conv(client, h).json()["id"]
    say(client, h, a, "Remise de 50% aujourd'hui")
    assert len(listing(client, h, q="50%")) == 1
    assert listing(client, h, q="%") != [] and listing(client, h, q="_") == []   # « _ » n'est pas un joker


def test_search_is_limited_to_own_conversations(client, h, db):
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid, "secret-unique")
    from .test_auth import token_from_outbox
    other = {"email": "autre@example.com", "password": "motdepasse123", "display_name": "A"}
    client.post(f"{BASE}/auth/register", json=other)
    client.post(f"{BASE}/auth/verify-email", json={"token": token_from_outbox()})
    tok = client.post(f"{BASE}/auth/login", json={"email": other["email"], "password": other["password"]}).json()["access_token"]
    h2 = {"Authorization": f"Bearer {tok}"}
    assert listing(client, h2, q="secret-unique") == []
    assert client.get(f"{BASE}/conversations/{cid}/export", headers=h2).status_code == 404


def test_export_markdown(client, h):
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid, "Bonjour **Elio**")
    r = client.get(f"{BASE}/conversations/{cid}/export", headers=h)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/markdown")
    assert r.headers["content-disposition"] == f'attachment; filename="elio-{cid[:8]}.md"'
    body = r.text
    assert body.startswith("# Bonjour **Elio**") and "**Vous**" in body and "**Elio**" in body
    assert "Assistant général" in body
    assert client.get(f"{BASE}/conversations/{cid}/export").status_code == 401


def test_regenerate_replaces_last_reply(client, h, db):
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid, "Bonjour")
    first_id = db.scalars(select(Message).where(Message.role == "assistant")).one().id
    r = client.post(f"{BASE}/conversations/{cid}/regenerate", headers=h)
    assert r.status_code == 200 and events(r)[-1]["type"] == "done"
    msgs = client.get(f"{BASE}/conversations/{cid}", headers=h).json()["messages"]
    assert [m["role"] for m in msgs] == ["user", "assistant"]      # pas de doublon
    assert msgs[1]["id"] != str(first_id)                          # nouvelle réponse


def test_regenerate_works_as_retry_after_failure(client, h):
    app.dependency_overrides[get_provider] = lambda: FailingProvider()
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid, "Salut")
    assert [m["role"] for m in client.get(f"{BASE}/conversations/{cid}", headers=h).json()["messages"]] == ["user"]
    from app.ai.gateway import MockProvider
    app.dependency_overrides[get_provider] = lambda: MockProvider(delay=0)
    r = client.post(f"{BASE}/conversations/{cid}/regenerate", headers=h)
    assert events(r)[-1]["type"] == "done"
    msgs = client.get(f"{BASE}/conversations/{cid}", headers=h).json()["messages"]
    assert [m["role"] for m in msgs] == ["user", "assistant"]      # le message utilisateur n'est pas dupliqué


def test_regenerate_edge_cases(client, h, monkeypatch):
    cid = new_conv(client, h).json()["id"]
    assert client.post(f"{BASE}/conversations/{cid}/regenerate", headers=h).status_code == 409   # rien à régénérer
    say(client, h, cid, "Bonjour")
    client.patch(f"{BASE}/conversations/{cid}", headers=h, json={"status": "archived"})
    assert client.post(f"{BASE}/conversations/{cid}/regenerate", headers=h).status_code == 409
    assert client.post(f"{BASE}/conversations/00000000-0000-0000-0000-000000000000/regenerate", headers=h).status_code == 404
    assert client.post(f"{BASE}/conversations/{cid}/regenerate").status_code == 401


def test_regenerate_respects_quota_without_losing_the_reply(client, h, db, monkeypatch):
    from app.config import settings
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid, "Bonjour")
    monkeypatch.setattr(settings, "quota_free_daily_messages", 1)
    assert client.post(f"{BASE}/conversations/{cid}/regenerate", headers=h).status_code == 429
    msgs = client.get(f"{BASE}/conversations/{cid}", headers=h).json()["messages"]
    assert [m["role"] for m in msgs] == ["user", "assistant"]      # l'ancienne réponse est conservée
