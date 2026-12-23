import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import SessionLocal
from .routers import assistants, auth, conversations, usage, users
from .seed import seed_assistants

logger = logging.getLogger("elio")


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        with SessionLocal() as db:
            seed_assistants(db)
    except Exception:  # base absente ou migrations non appliquées
        logger.warning("Catalogue non initialisé : lancez `alembic upgrade head`.")
    yield


app = FastAPI(title=settings.app_name, version=settings.version, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
api = APIRouter(prefix="/api/v1")


@api.get("/health", tags=["system"])
def health() -> dict:
    return {"status": "ok", "app": settings.app_name, "version": settings.version}


api.include_router(auth.router)
api.include_router(users.router)
api.include_router(assistants.router)
api.include_router(conversations.router)
api.include_router(usage.router)
app.include_router(api)
