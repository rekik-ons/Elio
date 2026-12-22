"""Quotas et suivi de consommation. Appliqués côté serveur, avant tout appel au fournisseur IA."""
from dataclasses import dataclass
from datetime import datetime, time, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .models import UsageRecord, User
from .models.user import utcnow


@dataclass(frozen=True)
class Limits:
    messages_per_day: int
    tokens_per_day: int


def limits_for(user: User) -> Limits:
    if user.plan == "premium":
        return Limits(settings.quota_premium_daily_messages, settings.quota_premium_daily_tokens)
    return Limits(settings.quota_free_daily_messages, settings.quota_free_daily_tokens)


def day_window(now: datetime | None = None) -> tuple[datetime, datetime]:
    """Jour courant en UTC : (début inclus, fin exclue)."""
    now = now or utcnow()
    start = datetime.combine(now.astimezone(timezone.utc).date(), time.min, tzinfo=timezone.utc)
    return start, start + timedelta(days=1)


def usage_summary(db: Session, user: User, now: datetime | None = None) -> dict:
    start, end = day_window(now)
    messages, tokens_in, tokens_out = db.execute(
        select(func.count(UsageRecord.id), func.coalesce(func.sum(UsageRecord.tokens_in), 0), func.coalesce(func.sum(UsageRecord.tokens_out), 0)).where(
            UsageRecord.user_id == user.id, UsageRecord.kind == "chat", UsageRecord.created_at >= start, UsageRecord.created_at < end
        )
    ).one()
    limits = limits_for(user)
    tokens = int(tokens_in) + int(tokens_out)
    ratio = max(messages / limits.messages_per_day, tokens / limits.tokens_per_day)
    return {
        "plan": user.plan,
        "messages_today": int(messages),
        "messages_limit": limits.messages_per_day,
        "tokens_today": tokens,
        "tokens_limit": limits.tokens_per_day,
        "warning": ratio >= settings.quota_warning_ratio,
        "exceeded": ratio >= 1,
        "resets_at": end,
    }


def ensure_quota(db: Session, user: User) -> None:
    """Refuse (429) si une limite journalière est atteinte. Aucun appel IA n'est fait dans ce cas."""
    summary = usage_summary(db, user)
    if summary["exceeded"]:
        retry = max(1, int((summary["resets_at"] - utcnow()).total_seconds()))
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Quota exceeded", headers={"Retry-After": str(retry)})


def estimate_tokens(text: str) -> int:
    """Estimation grossière (≈ 4 caractères par token) quand le fournisseur ne donne pas le décompte."""
    return max(1, len(text) // 4) if text else 0


def cost_of(tokens_in: int, tokens_out: int) -> float | None:
    if settings.ai_price_in_per_mtok is None or settings.ai_price_out_per_mtok is None:
        return None
    return (tokens_in * settings.ai_price_in_per_mtok + tokens_out * settings.ai_price_out_per_mtok) / 1_000_000


def record_chat_usage(
    db: Session, user_id, conversation_id, assistant_slug: str, provider: str,
    tokens_in: int, tokens_out: int, estimated: bool,
) -> UsageRecord:
    rec = UsageRecord(
        user_id=user_id, conversation_id=conversation_id, kind="chat", assistant_slug=assistant_slug,
        provider=provider, tokens_in=tokens_in, tokens_out=tokens_out, estimated=estimated,
        cost_estimate=cost_of(tokens_in, tokens_out),
    )
    db.add(rec)
    return rec
