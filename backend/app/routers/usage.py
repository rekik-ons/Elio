from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import UsageRecord, User
from ..quota import usage_summary
from ..schemas import UsageRecordOut, UsageSummaryOut

router = APIRouter(prefix="/usage", tags=["usage"])


@router.get("/summary", response_model=UsageSummaryOut)
def summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return usage_summary(db, user)


@router.get("/records", response_model=list[UsageRecordOut])
def records(
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(UsageRecord).where(UsageRecord.user_id == user.id)
    return db.scalars(stmt.order_by(UsageRecord.created_at.desc()).limit(limit).offset(offset)).all()
