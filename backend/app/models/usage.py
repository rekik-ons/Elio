import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Uuid, true
from sqlalchemy.orm import Mapped, mapped_column

from ..db import Base
from .user import utcnow


class UsageRecord(Base):
    """Une consommation (appel IA, plus tard : stockage, recherche web…), base des quotas et des coûts."""

    __tablename__ = "usage_records"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    conversation_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("conversations.id", ondelete="SET NULL"), nullable=True
    )
    kind: Mapped[str] = mapped_column(String(20), default="chat")
    assistant_slug: Mapped[str] = mapped_column(String(50), default="")
    provider: Mapped[str] = mapped_column(String(30), default="")
    tokens_in: Mapped[int] = mapped_column(Integer, default=0)
    tokens_out: Mapped[int] = mapped_column(Integer, default=0)
    estimated: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    cost_estimate: Mapped[float | None] = mapped_column(Float, nullable=True)  # inconnu tant qu'aucun tarif n'est configuré
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
