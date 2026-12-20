"""Logique de conversation : contexte, streaming SSE et persistance des réponses."""
import json
import logging
from collections.abc import AsyncIterator

from sqlalchemy import select
from sqlalchemy.orm import Session

from .ai.gateway import ChatMessage, ModelProvider, ProviderError
from .ai.prompts import system_prompt
from .models import Conversation, Message
from .models.user import utcnow

logger = logging.getLogger("elio.chat")

MAX_CONTEXT_MESSAGES = 20
TITLE_MAX = 60


def title_from(text: str) -> str:
    one_line = " ".join(text.split())
    return one_line if len(one_line) <= TITLE_MAX else one_line[: TITLE_MAX - 1].rstrip() + "…"


def sse(event: dict) -> str:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"


def build_history(db: Session, conversation_id) -> list[ChatMessage]:
    rows = db.scalars(
        select(Message)
        .where(Message.conversation_id == conversation_id, Message.status != "error")
        .order_by(Message.created_at.desc())
        .limit(MAX_CONTEXT_MESSAGES)
    ).all()
    return [ChatMessage(m.role, m.content) for m in reversed(rows) if m.content.strip()]


async def stream_reply(
    db: Session, conversation: Conversation, user_message: Message, provider: ModelProvider
) -> AsyncIterator[str]:
    """Génère la réponse en flux. Ce qui a été reçu est toujours enregistré, même si le client annule."""
    system = system_prompt(conversation.assistant.slug)
    history = build_history(db, conversation.id)

    yield sse({"type": "start", "user_message_id": str(user_message.id)})

    parts: list[str] = []
    completed = False
    error_code: str | None = None
    try:
        async for chunk in provider.stream(system, history):
            parts.append(chunk)
            yield sse({"type": "delta", "text": chunk})
        completed = True
    except ProviderError as exc:
        error_code = exc.code
        # Journal technique sans contenu utilisateur
        logger.warning("provider.error provider=%s code=%s", provider.name, exc.code)
    finally:
        # Exécuté aussi quand le client interrompt le flux : on garde le texte partiel
        text = "".join(parts).strip()
        saved: Message | None = None
        if text:
            saved = Message(
                conversation_id=conversation.id,
                role="assistant",
                content=text,
                status="error" if error_code else ("complete" if completed else "cancelled"),
            )
            db.add(saved)
        conversation.updated_at = utcnow()
        db.commit()

    if error_code:
        yield sse({"type": "error", "code": error_code})
    else:
        yield sse({"type": "done", "message_id": str(saved.id) if saved else None})
