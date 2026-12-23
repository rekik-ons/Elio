import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import PlainTextResponse, StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..ai.gateway import ModelProvider, get_provider
from ..ai.intent import SUGGESTION_THRESHOLD, classify
from ..chat import stream_reply, title_from
from ..db import get_db
from ..deps import get_current_user
from ..models import Assistant, Conversation, Message, User
from ..models.user import utcnow
from ..quota import ensure_quota
from ..schemas import (
    ConversationCreate,
    ConversationDetail,
    ConversationOut,
    ConversationUpdate,
    MessageCreate,
)

router = APIRouter(prefix="/conversations", tags=["conversations"])

STREAM_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}


def _out(c: Conversation, preview: str = "") -> dict:
    return {
        "id": c.id, "assistant_slug": c.assistant.slug, "title": c.title, "status": c.status,
        "pinned": c.pinned, "preview": preview, "created_at": c.created_at, "updated_at": c.updated_at,
    }


def _owned(db: Session, user: User, conversation_id: uuid.UUID) -> Conversation:
    """Retourne la conversation si elle appartient à l'utilisateur, sinon 404 (jamais 403 : on ne révèle rien)."""
    conv = db.scalar(
        select(Conversation).where(Conversation.id == conversation_id, Conversation.user_id == user.id)
    )
    if conv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")
    return conv


def _previews(db: Session, ids: list[uuid.UUID]) -> dict[uuid.UUID, str]:
    """Début du dernier message de chaque conversation, en une seule requête."""
    if not ids:
        return {}
    rn = func.row_number().over(partition_by=Message.conversation_id, order_by=Message.created_at.desc()).label("rn")
    sub = select(Message.conversation_id.label("cid"), Message.content.label("content"), rn).where(
        Message.conversation_id.in_(ids)
    ).subquery()
    rows = db.execute(select(sub.c.cid, sub.c.content).where(sub.c.rn == 1)).all()
    return {cid: " ".join(content.split())[:120] for cid, content in rows}


def _like(q: str) -> str:
    escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


@router.get("", response_model=list[ConversationOut])
def list_conversations(
    state: Annotated[str, Query(alias="status", pattern="^(active|archived|all)$")] = "active",
    q: Annotated[str | None, Query(max_length=100)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Conversation).where(Conversation.user_id == user.id)
    if state != "all":
        stmt = stmt.where(Conversation.status == state)
    if q and q.strip():
        pattern = _like(q.strip())
        in_messages = (
            select(Message.id)
            .where(Message.conversation_id == Conversation.id, Message.content.ilike(pattern, escape="\\"))
            .exists()
        )
        stmt = stmt.where(or_(Conversation.title.ilike(pattern, escape="\\"), in_messages))
    rows = db.scalars(
        stmt.order_by(Conversation.pinned.desc(), Conversation.updated_at.desc()).limit(limit).offset(offset)
    ).all()
    previews = _previews(db, [c.id for c in rows])
    return [_out(c, previews.get(c.id, "")) for c in rows]


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    data: ConversationCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    assistant = db.scalar(
        select(Assistant).where(Assistant.slug == data.assistant_slug, Assistant.enabled.is_(True))
    )
    if assistant is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Assistant not found")
    if assistant.status != "available":
        raise HTTPException(status.HTTP_409_CONFLICT, "Assistant not available yet")
    conv = Conversation(user_id=user.id, assistant_id=assistant.id)
    db.add(conv)
    db.commit()
    return _out(conv)


@router.get("/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    conv = _owned(db, user, conversation_id)
    return {**_out(conv), "messages": conv.messages}


@router.patch("/{conversation_id}", response_model=ConversationOut)
def update_conversation(
    conversation_id: uuid.UUID,
    data: ConversationUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = _owned(db, user, conversation_id)
    if data.title is not None:
        conv.title = data.title.strip() or conv.title
    if data.status is not None:
        conv.status = data.status
    if data.pinned is not None:
        conv.pinned = data.pinned
    db.commit()
    return _out(conv)


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> Response:
    db.delete(_owned(db, user, conversation_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{conversation_id}/export", response_class=PlainTextResponse)
def export_conversation(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Export Markdown d'une conversation (le PDF viendra avec le module d'export de documents)."""
    conv = _owned(db, user, conversation_id)
    lines = [
        f"# {conv.title or 'Conversation Elio'}",
        "",
        f"*Assistant : {conv.assistant.name} — exporté le {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC*",
        "",
    ]
    for m in conv.messages:
        who = "Vous" if m.role == "user" else "Elio"
        note = {"cancelled": " *(réponse interrompue)*", "error": " *(réponse incomplète)*"}.get(m.status, "")
        lines += ["---", "", f"**{who}**{note}", "", m.content, ""]
    return PlainTextResponse(
        "\n".join(lines),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="elio-{str(conv.id)[:8]}.md"'},
    )


@router.post("/{conversation_id}/messages")
async def send_message(
    conversation_id: uuid.UUID,
    data: MessageCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    provider: ModelProvider = Depends(get_provider),
):
    conv = _owned(db, user, conversation_id)
    if conv.status == "archived":
        raise HTTPException(status.HTTP_409_CONFLICT, "Conversation is archived")
    ensure_quota(db, user)  # avant d'enregistrer : un message refusé n'est pas stocké

    content = data.content.strip()
    user_message = Message(conversation_id=conv.id, role="user", content=content)
    suggestion = None
    if conv.assistant.slug == "general":
        intent = classify(content)
        user_message.intent, user_message.intent_confidence = intent.slug, intent.confidence
        previous = db.scalar(
            select(func.count(Message.id)).where(Message.conversation_id == conv.id, Message.role == "user")
        )
        if previous == 0 and intent.slug != "general" and intent.confidence >= SUGGESTION_THRESHOLD:
            target = db.scalar(select(Assistant).where(Assistant.slug == intent.slug, Assistant.enabled.is_(True)))
            if target:  # on propose, on n'impose jamais
                suggestion = {
                    "assistant_slug": target.slug,
                    "confidence": round(intent.confidence, 2),
                    "available": target.status == "available",
                }
    db.add(user_message)
    if not conv.title:
        conv.title = title_from(content)
    conv.updated_at = utcnow()
    db.commit()

    return StreamingResponse(
        stream_reply(db, conv, user_message, provider, user, suggestion),
        media_type="text/event-stream",
        headers=STREAM_HEADERS,
    )


@router.post("/{conversation_id}/regenerate")
async def regenerate(
    conversation_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    provider: ModelProvider = Depends(get_provider),
):
    """Régénère la dernière réponse. Sert aussi de « réessayer » quand la réponse a échoué."""
    conv = _owned(db, user, conversation_id)
    if conv.status == "archived":
        raise HTTPException(status.HTTP_409_CONFLICT, "Conversation is archived")
    ensure_quota(db, user)  # avant de supprimer l'ancienne réponse

    def last_message() -> Message | None:
        return db.scalar(
            select(Message).where(Message.conversation_id == conv.id).order_by(Message.created_at.desc()).limit(1)
        )

    last = last_message()
    if last is not None and last.role == "assistant":
        db.delete(last)
        db.flush()
        last = last_message()
    if last is None or last.role != "user":
        raise HTTPException(status.HTTP_409_CONFLICT, "Nothing to regenerate")
    db.commit()

    return StreamingResponse(
        stream_reply(db, conv, last, provider, user), media_type="text/event-stream", headers=STREAM_HEADERS
    )
