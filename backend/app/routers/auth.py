import uuid
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..emailer import send_email
from ..models import User
from ..schemas import (
    ForgotPasswordIn,
    LoginIn,
    MessageOut,
    RegisterIn,
    ResendVerificationIn,
    ResetPasswordIn,
    TokenOut,
    UserOut,
    VerifyEmailIn,
)
from ..security import (
    create_token,
    decode_token,
    hash_password,
    password_fingerprint,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

# Hash factice pour garder un temps de réponse constant si l'email est inconnu
_DUMMY_HASH = hash_password("dummy-password")


def _send_verification(user: User) -> None:
    token = create_token(
        str(user.id), "verify", timedelta(hours=settings.verify_token_hours)
    )
    link = f"{settings.frontend_url}/verify-email?token={token}"
    send_email(user.email, "Elio — confirmez votre email", f"Confirmez votre compte : {link}")


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.email == data.email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    user = User(
        email=data.email,
        password_hash=hash_password(data.password),
        display_name=data.display_name,
        locale=data.locale,
    )
    db.add(user)
    db.commit()
    _send_verification(user)
    return user


@router.post("/verify-email", response_model=MessageOut)
def verify_email(data: VerifyEmailIn, db: Session = Depends(get_db)):
    payload = decode_token(data.token, "verify")
    user = db.get(User, uuid.UUID(payload["sub"])) if payload else None
    if user is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired token")
    if user.status == "pending":
        user.status = "active"
        db.commit()
    return MessageOut(detail="Email verified")


@router.post("/resend-verification", response_model=MessageOut, status_code=status.HTTP_202_ACCEPTED)
def resend_verification(data: ResendVerificationIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user and user.status == "pending":
        _send_verification(user)
    # Réponse identique dans tous les cas : ne révèle pas si l'email existe
    return MessageOut(detail="If the account is awaiting verification, an email has been sent")


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email))
    ok = verify_password(data.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")
    if user.status == "pending":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Email not verified")
    if user.status == "suspended":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Account suspended")
    token = create_token(
        str(user.id), "access", timedelta(minutes=settings.access_token_minutes)
    )
    return TokenOut(access_token=token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout() -> Response:
    # JWT sans état : le client supprime son jeton. Révocation serveur prévue plus tard.
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/forgot-password", response_model=MessageOut, status_code=status.HTTP_202_ACCEPTED)
def forgot_password(data: ForgotPasswordIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if user and user.status != "suspended":
        token = create_token(
            str(user.id),
            "reset",
            timedelta(minutes=settings.reset_token_minutes),
            fp=password_fingerprint(user.password_hash),
        )
        link = f"{settings.frontend_url}/reset-password?token={token}"
        send_email(user.email, "Elio — réinitialisation du mot de passe", f"Nouveau mot de passe : {link}")
    # Même réponse dans tous les cas : ne révèle pas si l'email existe
    return MessageOut(detail="If the account exists, an email has been sent")


@router.post("/reset-password", response_model=MessageOut)
def reset_password(data: ResetPasswordIn, db: Session = Depends(get_db)):
    payload = decode_token(data.token, "reset")
    user = db.get(User, uuid.UUID(payload["sub"])) if payload else None
    if user is None or payload.get("fp") != password_fingerprint(user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired token")
    user.password_hash = hash_password(data.new_password)
    if user.status == "pending":
        user.status = "active"  # lien reçu par email = adresse prouvée
    db.commit()
    return MessageOut(detail="Password updated")
