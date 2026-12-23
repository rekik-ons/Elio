from sqlalchemy import select

from app.models import Assistant
from app.seed import ASSISTANTS, seed_assistants

from .test_auth import BASE, CREDS, auth_header, register_and_verify


def authed(client, db):
    seed_assistants(db)
    register_and_verify(client)
    return auth_header(client)


def test_catalog_requires_authentication(client):
    assert client.get(f"{BASE}/assistants").status_code == 401
    assert client.get(f"{BASE}/assistants/general").status_code == 401


def test_list_returns_all_nine_in_order(client, db):
    r = client.get(f"{BASE}/assistants", headers=authed(client, db))
    assert r.status_code == 200
    slugs = [a["slug"] for a in r.json()]
    assert slugs == [a["slug"] for a in ASSISTANTS] and len(slugs) == 9
    assert {"slug", "name", "description", "category", "accent", "status"} <= r.json()[0].keys()


def test_filter_by_category(client, db):
    h = authed(client, db)
    r = client.get(f"{BASE}/assistants", params={"category": "knowledge"}, headers=h)
    assert [a["slug"] for a in r.json()] == ["research", "documents", "learning"]
    assert client.get(f"{BASE}/assistants", params={"category": "nope"}, headers=h).status_code == 422


def test_search_is_case_insensitive_and_covers_description(client, db):
    h = authed(client, db)
    by_name = client.get(f"{BASE}/assistants", params={"q": "VOYAGE"}, headers=h).json()
    assert [a["slug"] for a in by_name] == ["travel"]
    by_desc = client.get(f"{BASE}/assistants", params={"q": "flashcards"}, headers=h).json()
    assert [a["slug"] for a in by_desc] == ["learning"]
    assert client.get(f"{BASE}/assistants", params={"q": "zzzz"}, headers=h).json() == []


def test_get_one_and_404(client, db):
    h = authed(client, db)
    assert client.get(f"{BASE}/assistants/documents", headers=h).json()["name"] == "Documents & PDF"
    assert client.get(f"{BASE}/assistants/unknown", headers=h).status_code == 404


def test_disabled_assistant_is_hidden(client, db):
    h = authed(client, db)
    db.scalar(select(Assistant).where(Assistant.slug == "travel")).enabled = False
    db.commit()
    slugs = [a["slug"] for a in client.get(f"{BASE}/assistants", headers=h).json()]
    assert "travel" not in slugs and len(slugs) == 8
    assert client.get(f"{BASE}/assistants/travel", headers=h).status_code == 404


def test_seed_is_idempotent_and_keeps_admin_switch(db):
    assert seed_assistants(db) == 9
    assert seed_assistants(db) == 0
    row = db.scalar(select(Assistant).where(Assistant.slug == "career"))
    row.enabled = False
    db.commit()
    seed_assistants(db)
    assert db.scalar(select(Assistant).where(Assistant.slug == "career")).enabled is False
    assert len(db.scalars(select(Assistant)).all()) == 9
