import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(default="", max_length=100)
    locale: str = Field(default="fr", pattern="^(fr|en|ar)$")

    @field_validator("email")
    @classmethod
    def lower(cls, v: str) -> str:
        return v.lower()


class LoginIn(BaseModel):
    email: EmailStr
    password: str

    @field_validator("email")
    @classmethod
    def lower(cls, v: str) -> str:
        return v.lower()


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class VerifyEmailIn(BaseModel):
    token: str


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResendVerificationIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    email: EmailStr
    display_name: str
    locale: str
    timezone: str
    status: str
    created_at: datetime


class UserUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=100)
    locale: str | None = Field(default=None, pattern="^(fr|en|ar)$")
    timezone: str | None = Field(default=None, max_length=64)


class MessageOut(BaseModel):
    detail: str


class AssistantOut(BaseModel):
    slug: str
    name: str
    description: str
    category: str
    icon: str
    accent: str
    status: str  # available | soon
    capabilities: list[str]
    examples: list[str]


class AssistantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    slug: str
    name: str
    description: str
    category: str
    accent: str
    status: str
    prompt_version: str


class ConversationCreate(BaseModel):
    assistant_slug: str = Field(default="general", max_length=50)


class ConversationUpdate(BaseModel):
    pinned: bool | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    status: str | None = Field(default=None, pattern="^(active|archived)$")


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    role: str
    content: str
    status: str
    created_at: datetime


class ConversationOut(BaseModel):
    id: uuid.UUID
    assistant_slug: str
    title: str
    status: str
    pinned: bool = False
    preview: str = ""
    created_at: datetime
    updated_at: datetime


class ConversationDetail(ConversationOut):
    messages: list[ChatMessageOut]


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=8000)

    @field_validator("content")
    @classmethod
    def not_blank(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("content must not be blank")
        return v


class UsageSummaryOut(BaseModel):
    plan: str
    messages_today: int
    messages_limit: int
    tokens_today: int
    tokens_limit: int
    warning: bool
    exceeded: bool
    resets_at: datetime


class UsageRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    kind: str
    assistant_slug: str
    provider: str
    tokens_in: int
    tokens_out: int
    estimated: bool
    cost_estimate: float | None
    created_at: datetime


class RouteIn(BaseModel):
    text: str = Field(min_length=1, max_length=8000)


class RouteOut(BaseModel):
    assistant_slug: str
    confidence: float
    suggested: bool
    available: bool
