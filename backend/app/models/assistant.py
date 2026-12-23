import enum
import uuid

from sqlalchemy import Boolean, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from ..db import Base


class AssistantCategory(str, enum.Enum):
    general = "general"
    create = "create"        # écrire, communiquer
    knowledge = "knowledge"  # chercher, comprendre, apprendre
    life = "life"            # carrière, achats, voyage


class AssistantStatus(str, enum.Enum):
    available = "available"
    soon = "soon"


class Assistant(Base):
    __tablename__ = "assistants"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(20), index=True)
    accent: Mapped[str] = mapped_column(String(7), default="#6C5CE7")
    prompt_version: Mapped[str] = mapped_column(String(20), default="v1")
    status: Mapped[str] = mapped_column(String(20), default=AssistantStatus.soon.value)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)  # interrupteur admin
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
