import hashlib
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from .config import settings

_hasher = PasswordHasher()  # Argon2id par défaut


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def create_token(subject: str, purpose: str, expires: timedelta, **extra) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": subject, "purpose": purpose, "iat": now, "exp": now + expires, **extra}
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)


def decode_token(token: str, purpose: str) -> dict | None:
    """Retourne le payload si le jeton est valide pour ce usage, sinon None."""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError:
        return None
    return payload if payload.get("purpose") == purpose else None


def password_fingerprint(password_hash: str) -> str:
    """Lie un jeton de reset à l'ancien mot de passe : usage unique."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]
