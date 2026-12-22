import asyncio
import json
from datetime import datetime, timezone

import httpx
import pytest
from sqlalchemy import select

from app import quota
from app.ai.gateway import MockProvider, OpenAICompatProvider, get_provider
from app.config import settings
from app.main import app
from app.models import Message, UsageRecord, User

from .test_auth import BASE, CREDS, auth_header, register_and_verify
from .test_chat import collect, events, h, new_conv, sse_body  # noqa: F401  (fixtures)


def say(client, h, cid, text="Bonjour"):
    return client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": text})


def summary(client, h):
    return client.get(f"{BASE}/usage/summary", headers=h).json()


def test_requires_authentication(client):
    assert client.get(f"{BASE}/usage/summary").status_code == 401
    assert client.get(f"{BASE}/usage/records").status_code == 401


def test_usage_is_recorded_and_summarised(client, h, db):
    assert summary(client, h)["messages_today"] == 0
    cid = new_conv(client, h).json()["id"]
    done = events(say(client, h, cid))[-1]
    s = summary(client, h)
    assert s["messages_today"] == 1 and s["tokens_today"] > 0
    assert s["plan"] == "free" and s["messages_limit"] == 50 and s["warning"] is False
    assert done["usage"]["messages_today"] == 1                       # renvoyé aussi à la fin du flux

    rec = client.get(f"{BASE}/usage/records", headers=h).json()
    assert len(rec) == 1 and rec[0]["estimated"] is True and rec[0]["cost_estimate"] is None
    assert rec[0]["provider"] == "mock" and rec[0]["assistant_slug"] == "general"


def test_failed_call_without_text_is_not_charged(client, h):
    from .test_chat import FailingProvider
    app.dependency_overrides[get_provider] = lambda: FailingProvider()
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid)
    assert summary(client, h)["messages_today"] == 0


def test_daily_message_limit_blocks_before_any_ai_call(client, h, db, monkeypatch):
    monkeypatch.setattr(settings, "quota_free_daily_messages", 2)
    cid = new_conv(client, h).json()["id"]
    assert say(client, h, cid, "un").status_code == 200
    assert say(client, h, cid, "deux").status_code == 200
    blocked = say(client, h, cid, "trois")
    assert blocked.status_code == 429 and int(blocked.headers["retry-after"]) > 0
    # le message refusé n'a pas été enregistré
    assert [m.content for m in db.scalars(select(Message).where(Message.role == "user")).all()] == ["un", "deux"]
    assert summary(client, h)["exceeded"] is True


def test_token_limit_and_warning_threshold(client, h, monkeypatch):
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid)
    used = summary(client, h)["tokens_today"]
    monkeypatch.setattr(settings, "quota_free_daily_tokens", int(used / 0.85))  # on est à ~85 %
    s = summary(client, h)
    assert s["warning"] is True and s["exceeded"] is False
    monkeypatch.setattr(settings, "quota_free_daily_tokens", used)              # 100 %
    assert say(client, h, cid).status_code == 429


def test_premium_plan_has_higher_limits(client, h, db, monkeypatch):
    monkeypatch.setattr(settings, "quota_free_daily_messages", 1)
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid)
    assert say(client, h, cid).status_code == 429
    db.scalar(select(User)).plan = "premium"
    db.commit()
    assert say(client, h, cid).status_code == 200
    assert summary(client, h)["plan"] == "premium"


def test_usage_is_per_user(client, h, db):
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid)
    other = {"email": "autre@example.com", "password": "motdepasse123", "display_name": "A"}
    client.post(f"{BASE}/auth/register", json=other)
    from .test_auth import token_from_outbox
    client.post(f"{BASE}/auth/verify-email", json={"token": token_from_outbox()})
    tok = client.post(f"{BASE}/auth/login", json={"email": other["email"], "password": other["password"]}).json()["access_token"]
    h2 = {"Authorization": f"Bearer {tok}"}
    assert summary(client, h2)["messages_today"] == 0
    assert client.get(f"{BASE}/usage/records", headers=h2).json() == []


def test_day_window_is_utc_and_resets_at_midnight():
    start, end = quota.day_window(datetime(2026, 12, 20, 23, 59, tzinfo=timezone.utc))
    assert start == datetime(2026, 12, 20, tzinfo=timezone.utc) and end == datetime(2026, 12, 21, tzinfo=timezone.utc)


def test_cost_is_unknown_without_prices_and_computed_with(monkeypatch):
    assert quota.cost_of(1000, 1000) is None
    monkeypatch.setattr(settings, "ai_price_in_per_mtok", 1.0)
    monkeypatch.setattr(settings, "ai_price_out_per_mtok", 2.0)
    assert quota.cost_of(1_000_000, 500_000) == pytest.approx(2.0)


class UsageProvider(MockProvider):
    def __init__(self):
        super().__init__(delay=0)

    async def stream(self, system, messages):
        async for c in super().stream(system, messages):
            yield c
        self.usage = (120, 45)


def test_real_provider_usage_replaces_estimate(client, h, db):
    app.dependency_overrides[get_provider] = lambda: UsageProvider()
    cid = new_conv(client, h).json()["id"]
    say(client, h, cid)
    rec = db.scalars(select(UsageRecord)).one()
    assert (rec.tokens_in, rec.tokens_out, rec.estimated) == (120, 45, False)
    assert db.scalars(select(Message).where(Message.role == "assistant")).one().token_usage == 45


def test_openai_compat_requests_and_reads_usage():
    seen = {}

    def handler(request):
        seen["body"] = json.loads(request.content)
        body = sse_body("Bon", "jour").replace(
            b"data: [DONE]",
            ('data: ' + json.dumps({"choices": [], "usage": {"prompt_tokens": 12, "completion_tokens": 3}})).encode() + b"\n\ndata: [DONE]",
        )
        return httpx.Response(200, content=body)

    p = OpenAICompatProvider("https://x/v1", "k", "m", transport=httpx.MockTransport(handler))
    assert asyncio.run(collect(p)) == "Bonjour"
    assert seen["body"]["stream_options"] == {"include_usage": True}
    assert p.usage == (12, 3)

    p2 = OpenAICompatProvider("https://x/v1", "k", "m", include_usage=False, transport=httpx.MockTransport(handler))
    asyncio.run(collect(p2))
    assert "stream_options" not in seen["body"]


def test_settings_are_read_from_env_file(tmp_path, monkeypatch):
    from app.config import Settings
    for var in ("AI_MODEL", "DATABASE_URL"):
        monkeypatch.delenv(var, raising=False)
    env = tmp_path / ".env"
    env.write_text("AI_MODEL=mon-modele\nDATABASE_URL=sqlite:///./x.db\nUNKNOWN_VAR=1\n", encoding="utf-8")
    s = Settings(_env_file=str(env))
    assert s.ai_model == "mon-modele" and s.database_url == "sqlite:///./x.db"
