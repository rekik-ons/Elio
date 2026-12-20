import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai.gateway import ModelProvider, get_provider
from ..chat import stream_reply, title_from
from ..db import get_db
from ..deps import get_current_user
from ..models import Assistant, Conversation, Message, User
from ..models.user import utcnow
from ..schemas import (
    ConversationCreate,
    ConversationDetail,
    ConversationOut,
    ConversationUpdate,
    MessageCreate,
)

router = APIRouter(prefix="/conversations", tags=["conversations"])


def _out(c: Conversation) -> dict:
    return {
        "id": c.id, "assistant_slug": c.assistant.slug, "title": c.title,
        "status": c.status, "created_at": c.created_at, "updated_at": c.updated_at,
    }


def _owned(db: Session, user: User, conversation_id: uuid.UUID) -> Conversation:
    """Retourne la conversation si elle appartient à l'utilisateur, sinon 404 (jamais 403 : on ne révèle rien)."""
    conv = db.scalar(
        select(Conversation).where(Conversation.id == conversation_id, Conversation.user_id == user.id)
    )
    if conv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found")
    return conv


@router.get("", response_model=list[ConversationOut])
def list_conversations(
    state: Annotated[str, Query(alias="status", pattern="^(active|archived|all)$")] = "active",
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Conversation).where(Conversation.user_id == user.id)
    if state != "all":
        stmt = stmt.where(Conversation.status == state)
    rows = db.scalars(stmt.order_by(Conversation.updated_at.desc()).limit(limit).offset(offset)).all()
    return [_out(c) for c in rows]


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
    db.commit()
    return _out(conv)


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> Response:
    db.delete(_owned(db, user, conversation_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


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

    user_message = Message(conversation_id=conv.id, role="user", content=data.content.strip())
    db.add(user_message)
    if not conv.title:
        conv.title = title_from(user_message.content)
    conv.updated_at = utcnow()
    db.commit()

    return StreamingResponse(
        stream_reply(db, conv, user_message, provider),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
