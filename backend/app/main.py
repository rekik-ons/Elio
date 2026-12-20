from fastapi import APIRouter, FastAPI

from .config import settings
from .routers import auth, users

app = FastAPI(title=settings.app_name, version=settings.version)
api = APIRouter(prefix="/api/v1")


@api.get("/health", tags=["system"])
def health() -> dict:
    return {"status": "ok", "app": settings.app_name, "version": settings.version}


api.include_router(auth.router)
api.include_router(users.router)
app.include_router(api)
