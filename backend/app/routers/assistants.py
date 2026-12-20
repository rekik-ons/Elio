from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import Assistant, User
from ..schemas import AssistantOut

router = APIRouter(prefix="/assistants", tags=["assistants"])


@router.get("", response_model=list[AssistantOut])
def list_assistants(
    category: Annotated[str | None, Query(pattern="^(general|create|knowledge|life)$")] = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Assistant).where(Assistant.enabled.is_(True)).order_by(Assistant.sort_order)
    if category:
        stmt = stmt.where(Assistant.category == category)
    if q and q.strip():
        term = f"%{q.strip()}%"
        stmt = stmt.where(or_(Assistant.name.ilike(term), Assistant.description.ilike(term), Assistant.slug.ilike(term)))
    return db.scalars(stmt).all()


@router.get("/{slug}", response_model=AssistantOut)
def get_assistant(slug: str, _user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(Assistant).where(Assistant.slug == slug, Assistant.enabled.is_(True)))
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Assistant not found")
    return row
