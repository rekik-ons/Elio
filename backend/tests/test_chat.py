import asyncio
import json

import httpx
import pytest
from fastapi import HTTPException
from sqlalchemy import select

from app.ai.gateway import (
    ChatMessage,
    MockProvider,
    OpenAICompatProvider,
    ProviderError,
    get_provider,
)
from app.chat import build_history, stream_reply
from app.config import settings
from app.main import app
from app.models import Conversation, Message, User
from app.seed import seed_assistants

from .test_auth import BASE, CREDS, auth_header, register_and_verify

OTHER = {"email": "autre@example.com", "password": "motdepasse123", "display_name": "Autre"}


@pytest.fixture()
def h(client, db):
    seed_assistants(db)
    register_and_verify(client)
    app.dependency_overrides[get_provider] = lambda: MockProvider(delay=0)
    return auth_header(client)


def new_conv(client, h, slug="general"):
    return client.post(f"{BASE}/conversations", json={"assistant_slug": slug}, headers=h)


def events(response) -> list[dict]:
    return [json.loads(b[6:]) for b in response.text.split("\n\n") if b.startswith("data: ")]


def test_requires_authentication(client):
    assert client.get(f"{BASE}/conversations").status_code == 401
    assert client.post(f"{BASE}/conversations", json={}).status_code == 401


def test_create_only_for_available_assistants(client, h):
    assert new_conv(client, h).status_code == 201
    assert new_conv(client, h, "travel").status_code == 409   # pas encore disponible
    assert new_conv(client, h, "nope").status_code == 404


def test_streaming_reply_is_persisted(client, h, db):
    cid = new_conv(client, h).json()["id"]
    r = client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": "Bonjour Elio"})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/event-stream")

    evs = events(r)
    assert evs[0]["type"] == "start" and evs[-1]["type"] == "done"
    streamed = "".join(e["text"] for e in evs if e["type"] == "delta").strip()
    assert len(evs) > 3 and "Bonjour Elio" in streamed

    detail = client.get(f"{BASE}/conversations/{cid}", headers=h).json()
    assert [m["role"] for m in detail["messages"]] == ["user", "assistant"]
    assert detail["messages"][1]["content"] == streamed
    assert detail["messages"][1]["status"] == "complete"
    assert detail["title"] == "Bonjour Elio"          # titre généré depuis le 1er message
    assert evs[-1]["message_id"] == detail["messages"][1]["id"]


def test_message_validation(client, h):
    cid = new_conv(client, h).json()["id"]
    url = f"{BASE}/conversations/{cid}/messages"
    assert client.post(url, headers=h, json={"content": ""}).status_code == 422
    assert client.post(url, headers=h, json={"content": "   "}).status_code == 422
    assert client.post(url, headers=h, json={"content": "x" * 8001}).status_code == 422


def test_conversations_are_isolated_between_users(client, h, db):
    cid = new_conv(client, h).json()["id"]
    client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": "secret"})
    client.post(f"{BASE}/auth/register", json=OTHER)
    from .test_auth import token_from_outbox
    client.post(f"{BASE}/auth/verify-email", json={"token": token_from_outbox()})
    tok = client.post(f"{BASE}/auth/login", json={"email": OTHER["email"], "password": OTHER["password"]}).json()["access_token"]
    h2 = {"Authorization": f"Bearer {tok}"}

    assert client.get(f"{BASE}/conversations", headers=h2).json() == []
    assert client.get(f"{BASE}/conversations/{cid}", headers=h2).status_code == 404
    assert client.patch(f"{BASE}/conversations/{cid}", headers=h2, json={"title": "pirate"}).status_code == 404
    assert client.delete(f"{BASE}/conversations/{cid}", headers=h2).status_code == 404
    assert client.post(f"{BASE}/conversations/{cid}/messages", headers=h2, json={"content": "hi"}).status_code == 404
    # la conversation d'origine est intacte
    assert client.get(f"{BASE}/conversations/{cid}", headers=h).json()["title"] == "secret"


def test_rename_archive_delete(client, h, db):
    cid = new_conv(client, h).json()["id"]
    client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": "hello"})
    assert client.patch(f"{BASE}/conversations/{cid}", headers=h, json={"title": "Mon titre"}).json()["title"] == "Mon titre"
    assert client.patch(f"{BASE}/conversations/{cid}", headers=h, json={"status": "bogus"}).status_code == 422

    client.patch(f"{BASE}/conversations/{cid}", headers=h, json={"status": "archived"})
    assert client.get(f"{BASE}/conversations", headers=h).json() == []
    assert len(client.get(f"{BASE}/conversations", params={"status": "archived"}, headers=h).json()) == 1
    assert client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": "x"}).status_code == 409

    assert client.delete(f"{BASE}/conversations/{cid}", headers=h).status_code == 204
    assert client.get(f"{BASE}/conversations/{cid}", headers=h).status_code == 404
    assert db.scalars(select(Message)).all() == []      # messages supprimés en cascade


def test_list_is_ordered_by_recent_activity(client, h):
    a = new_conv(client, h).json()["id"]
    b = new_conv(client, h).json()["id"]
    client.post(f"{BASE}/conversations/{a}/messages", headers=h, json={"content": "plus récent"})
    ids = [c["id"] for c in client.get(f"{BASE}/conversations", headers=h).json()]
    assert ids == [a, b]


class FailingProvider:
    name = "failing"

    def __init__(self, partial: str = ""):
        self.partial = partial

    async def stream(self, system, messages):
        if self.partial:
            yield self.partial
        raise ProviderError("timeout")


def test_provider_error_keeps_user_message_and_reports_code(client, h, db):
    app.dependency_overrides[get_provider] = lambda: FailingProvider()
    cid = new_conv(client, h).json()["id"]
    r = client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": "Salut"})
    assert events(r)[-1] == {"type": "error", "code": "timeout"}
    msgs = client.get(f"{BASE}/conversations/{cid}", headers=h).json()["messages"]
    assert [m["role"] for m in msgs] == ["user"]         # le message saisi n'est pas perdu


def test_provider_error_after_partial_text_saves_it_as_error(client, h):
    app.dependency_overrides[get_provider] = lambda: FailingProvider("Début de répon")
    cid = new_conv(client, h).json()["id"]
    client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": "Salut"})
    msgs = client.get(f"{BASE}/conversations/{cid}", headers=h).json()["messages"]
    assert msgs[-1]["status"] == "error" and msgs[-1]["content"] == "Début de répon"


def test_cancelled_stream_keeps_partial_text(client, h, db):
    cid = new_conv(client, h).json()["id"]
    conv = db.get(Conversation, __import__("uuid").UUID(cid))
    user_msg = Message(conversation_id=conv.id, role="user", content="Raconte-moi une histoire")
    db.add(user_msg)
    db.commit()

    async def run():
        gen = stream_reply(db, conv, user_msg, MockProvider(delay=0), db.scalar(select(User)))
        await gen.__anext__()                       # start
        await gen.__anext__()                       # 1er morceau
        await gen.__anext__()                       # 2e morceau
        await gen.aclose()                          # le client coupe la connexion

    asyncio.run(run())
    last = db.scalars(select(Message).where(Message.role == "assistant")).one()
    assert last.status == "cancelled" and last.content.startswith("Mode")


def test_history_excludes_errors_and_is_limited(client, h, db):
    cid = __import__("uuid").UUID(new_conv(client, h).json()["id"])
    for i in range(30):
        db.add(Message(conversation_id=cid, role="user", content=f"m{i}"))
    db.add(Message(conversation_id=cid, role="assistant", content="boom", status="error"))
    db.commit()
    hist = build_history(db, cid)
    assert len(hist) == 20 and hist[-1].content == "m29"
    assert all(m.content != "boom" for m in hist)


# ---------- Model Gateway ----------

def sse_body(*chunks: str) -> bytes:
    lines = [f"data: {json.dumps({'choices': [{'delta': {'content': c}}]})}" for c in chunks]
    return ("\n\n".join(lines) + "\n\ndata: [DONE]\n\n").encode()


async def collect(provider) -> str:
    return "".join([c async for c in provider.stream("sys", [ChatMessage("user", "hi")])])


def test_openai_compat_streams_and_sends_expected_request():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers["authorization"]
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, content=sse_body("Bon", "jour"))

    p = OpenAICompatProvider("https://api.example.com/v1/", "k", "m1", transport=httpx.MockTransport(handler))
    assert asyncio.run(collect(p)) == "Bonjour"
    assert seen["auth"] == "Bearer k"
    assert seen["body"]["stream"] is True and seen["body"]["model"] == "m1"
    assert seen["body"]["messages"][0] == {"role": "system", "content": "sys"}


@pytest.mark.parametrize("status_code,code", [(401, "auth"), (429, "rate_limited"), (500, "provider_error")])
def test_openai_compat_maps_http_errors(status_code, code):
    p = OpenAICompatProvider("https://x/v1", "k", "m", transport=httpx.MockTransport(lambda r: httpx.Response(status_code)))
    with pytest.raises(ProviderError) as e:
        asyncio.run(collect(p))
    assert e.value.code == code


def test_openai_compat_maps_network_failure():
    def boom(request):
        raise httpx.ConnectError("down")

    p = OpenAICompatProvider("https://x/v1", "k", "m", transport=httpx.MockTransport(boom))
    with pytest.raises(ProviderError) as e:
        asyncio.run(collect(p))
    assert e.value.code == "unavailable"


def test_get_provider_selection(monkeypatch):
    assert isinstance(get_provider(), MockProvider)
    monkeypatch.setattr(settings, "ai_provider", "openai_compat")
    monkeypatch.setattr(settings, "ai_model", "")
    with pytest.raises(HTTPException) as e:
        get_provider()
    assert e.value.status_code == 503
    monkeypatch.setattr(settings, "ai_model", "m")
    assert isinstance(get_provider(), OpenAICompatProvider)
    monkeypatch.setattr(settings, "ai_provider", "inconnu")
    with pytest.raises(HTTPException):
        get_provider()
