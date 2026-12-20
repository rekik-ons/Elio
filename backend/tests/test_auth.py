import re
from datetime import timedelta

from app import emailer
from app.security import create_token

BASE = "/api/v1"
CREDS = {"email": "Ons@Example.com", "password": "motdepasse123", "display_name": "Ons"}


def token_from_outbox() -> str:
    return re.search(r"token=([\w.\-]+)", emailer.outbox[-1].body).group(1)


def register_and_verify(client, creds=CREDS):
    assert client.post(f"{BASE}/auth/register", json=creds).status_code == 201
    r = client.post(f"{BASE}/auth/verify-email", json={"token": token_from_outbox()})
    assert r.status_code == 200


def login(client, password="motdepasse123", email="ons@example.com"):
    return client.post(f"{BASE}/auth/login", json={"email": email, "password": password})


def auth_header(client):
    return {"Authorization": f"Bearer {login(client).json()['access_token']}"}


def test_register_hashes_password_and_sends_email(client, db):
    r = client.post(f"{BASE}/auth/register", json=CREDS)
    assert r.status_code == 201
    body = r.json()
    assert body["email"] == "ons@example.com"  # normalisé
    assert body["status"] == "pending"
    assert "password" not in body and "password_hash" not in body
    from app.models import User
    assert db.query(User).one().password_hash.startswith("$argon2id$")
    assert len(emailer.outbox) == 1


def test_register_duplicate_and_weak_password(client):
    client.post(f"{BASE}/auth/register", json=CREDS)
    assert client.post(f"{BASE}/auth/register", json=CREDS).status_code == 409
    weak = {**CREDS, "email": "x@example.com", "password": "123"}
    assert client.post(f"{BASE}/auth/register", json=weak).status_code == 422


def test_login_requires_verified_email(client):
    client.post(f"{BASE}/auth/register", json=CREDS)
    assert login(client).status_code == 403


def test_full_flow_login_and_me(client):
    register_and_verify(client)
    r = login(client)
    assert r.status_code == 200
    me = client.get(f"{BASE}/users/me", headers=auth_header(client))
    assert me.status_code == 200 and me.json()["status"] == "active"


def test_login_wrong_password_and_unknown_user(client):
    register_and_verify(client)
    assert login(client, password="faux-faux-faux").status_code == 401
    assert login(client, email="nobody@example.com").status_code == 401


def test_me_requires_valid_token(client):
    assert client.get(f"{BASE}/users/me").status_code == 401
    bad = {"Authorization": "Bearer abc.def.ghi"}
    assert client.get(f"{BASE}/users/me", headers=bad).status_code == 401


def test_verify_token_cannot_be_used_as_access_token(client):
    register_and_verify(client)
    h = {"Authorization": f"Bearer {token_from_outbox()}"}
    assert client.get(f"{BASE}/users/me", headers=h).status_code == 401


def test_expired_verify_token_rejected(client, db):
    from app.models import User
    client.post(f"{BASE}/auth/register", json=CREDS)
    uid = str(db.query(User).one().id)
    expired = create_token(uid, "verify", timedelta(seconds=-5))
    assert client.post(f"{BASE}/auth/verify-email", json={"token": expired}).status_code == 400


def test_update_profile(client):
    register_and_verify(client)
    h = auth_header(client)
    r = client.patch(f"{BASE}/users/me", headers=h, json={"display_name": "Ons R.", "locale": "en"})
    assert r.status_code == 200
    assert r.json()["display_name"] == "Ons R." and r.json()["locale"] == "en"
    assert client.patch(f"{BASE}/users/me", headers=h, json={"locale": "xx"}).status_code == 422


def test_forgot_password_does_not_leak_existence(client):
    register_and_verify(client)
    emailer.outbox.clear()
    a = client.post(f"{BASE}/auth/forgot-password", json={"email": "ons@example.com"})
    b = client.post(f"{BASE}/auth/forgot-password", json={"email": "ghost@example.com"})
    assert a.status_code == b.status_code == 202 and a.json() == b.json()
    assert len(emailer.outbox) == 1  # seul le vrai compte reçoit un email


def test_reset_password_flow_and_single_use(client):
    register_and_verify(client)
    client.post(f"{BASE}/auth/forgot-password", json={"email": "ons@example.com"})
    token = token_from_outbox()
    r = client.post(f"{BASE}/auth/reset-password", json={"token": token, "new_password": "nouveau-mdp-123"})
    assert r.status_code == 200
    assert login(client).status_code == 401
    assert login(client, password="nouveau-mdp-123").status_code == 200
    # le même lien ne marche qu'une fois
    again = client.post(f"{BASE}/auth/reset-password", json={"token": token, "new_password": "autre-mdp-12345"})
    assert again.status_code == 400


def test_resend_verification(client):
    client.post(f"{BASE}/auth/register", json=CREDS)
    emailer.outbox.clear()
    a = client.post(f"{BASE}/auth/resend-verification", json={"email": "ons@example.com"})
    b = client.post(f"{BASE}/auth/resend-verification", json={"email": "ghost@example.com"})
    assert a.status_code == b.status_code == 202 and a.json() == b.json()
    assert len(emailer.outbox) == 1
    # le nouveau lien active bien le compte
    assert client.post(f"{BASE}/auth/verify-email", json={"token": token_from_outbox()}).status_code == 200
    emailer.outbox.clear()
    client.post(f"{BASE}/auth/resend-verification", json={"email": "ons@example.com"})
    assert emailer.outbox == []  # compte déjà actif : rien n'est envoyé


def test_cors_allows_frontend_origin(client):
    r = client.options(
        f"{BASE}/auth/login",
        headers={"Origin": "http://localhost:4200", "Access-Control-Request-Method": "POST"},
    )
    assert r.headers.get("access-control-allow-origin") == "http://localhost:4200"
