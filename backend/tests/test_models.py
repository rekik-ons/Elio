import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.models import User, UserPreference


def make_user(email="a@example.com"):
    return User(email=email, password_hash="hash")


def test_user_defaults(db):
    u = make_user()
    db.add(u)
    db.commit()
    assert isinstance(u.id, uuid.UUID)
    assert u.status == "pending"
    assert u.locale == "fr"
    assert u.is_admin is False
    assert u.created_at is not None


def test_email_unique(db):
    db.add(make_user())
    db.commit()
    db.add(make_user())
    with pytest.raises(IntegrityError):
        db.commit()


def test_preference_unique_per_user(db):
    u = make_user()
    u.preferences.append(UserPreference(key="tone", value="pro"))
    db.add(u)
    db.commit()
    u.preferences.append(UserPreference(key="tone", value="casual"))
    with pytest.raises(IntegrityError):
        db.commit()


def test_delete_user_cascades_preferences(db):
    u = make_user()
    u.preferences.append(UserPreference(key="lang", value="fr"))
    db.add(u)
    db.commit()
    db.delete(u)
    db.commit()
    assert db.scalars(select(UserPreference)).all() == []
