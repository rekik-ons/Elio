import pytest

from app.ai.intent import SUGGESTION_THRESHOLD, classify, normalize
from app.seed import seed_assistants

from .test_auth import BASE
from .test_chat import events, h, new_conv  # noqa: F401  (fixtures)


@pytest.mark.parametrize("text,slug", [
    ("Rédige un email pour demander un report de réunion", "writing"),
    ("Please proofread my cover essay", "writing"),
    ("Traduis ce message en anglais", "communication"),
    ("Résume ce PDF et ce contrat", "documents"),
    ("Aide-moi à réviser mon cours pour l'examen, fais un QCM", "learning"),
    ("Adapte mon CV à cette offre d'emploi", "career"),
    ("Quel ordinateur acheter avec un budget de 800 euros ?", "decisions"),
    ("Prépare un itinéraire de voyage à Lisbonne pour les vacances", "travel"),
    ("Vérifie cette statistique et donne les sources", "research"),
    ("Which laptop is worth it? Compare prices", "decisions"),
])
def test_classifies_clear_requests(text, slug):
    intent = classify(text)
    assert intent.slug == slug
    assert intent.confidence >= SUGGESTION_THRESHOLD


def test_small_talk_stays_general_with_low_confidence():
    intent = classify("Bonjour, comment ça va ?")
    assert intent.slug == "general" and intent.confidence < SUGGESTION_THRESHOLD


def test_ambiguous_request_is_not_forced():
    intent = classify("Rédige un email pour réserver un hôtel de voyage")  # écriture ET voyage
    assert intent.slug == "general" and intent.confidence < SUGGESTION_THRESHOLD


def test_confidence_grows_with_evidence():
    one = classify("Rédige une lettre").confidence
    more = classify("Rédige une lettre et corrige l'orthographe du rapport").confidence
    assert more > one


def test_normalize_strips_accents_and_apostrophes():
    assert normalize("Élève À L’école") == "eleve a l'ecole"


def test_route_endpoint_suggests_without_forcing(client, h):
    r = client.post(f"{BASE}/assistants/route", headers=h, json={"text": "Prépare mon voyage à Tunis"})
    assert r.status_code == 200
    assert r.json() == {"assistant_slug": "travel", "confidence": 0.65, "suggested": True, "available": False}
    ok = client.post(f"{BASE}/assistants/route", headers=h, json={"text": "salut"}).json()
    assert ok["suggested"] is False and ok["assistant_slug"] == "general"
    assert client.post(f"{BASE}/assistants/route", json={"text": "x"}).status_code == 401
    assert client.post(f"{BASE}/assistants/route", headers=h, json={"text": ""}).status_code == 422


def test_suggestion_event_only_on_first_message(client, h, db):
    cid = new_conv(client, h).json()["id"]
    url = f"{BASE}/conversations/{cid}/messages"
    first = events(client.post(url, headers=h, json={"content": "Rédige un email à mon propriétaire"}))
    sug = [e for e in first if e["type"] == "suggestion"]
    assert sug == [{"type": "suggestion", "assistant_slug": "writing", "confidence": 0.85, "available": False}]
    assert first[0]["type"] == "start" and first[1]["type"] == "suggestion"  # avant le texte

    second = events(client.post(url, headers=h, json={"content": "Rédige aussi une lettre"}))
    assert not [e for e in second if e["type"] == "suggestion"]               # pas de harcèlement


def test_no_suggestion_for_general_requests_and_intent_is_stored(client, h, db):
    from sqlalchemy import select
    from app.models import Message
    cid = new_conv(client, h).json()["id"]
    evs = events(client.post(f"{BASE}/conversations/{cid}/messages", headers=h, json={"content": "Bonjour"}))
    assert not [e for e in evs if e["type"] == "suggestion"]
    msg = db.scalars(select(Message).where(Message.role == "user")).one()
    assert msg.intent == "general" and msg.intent_confidence is not None
