from fastapi import APIRouter, FastAPI

from .config import settings

app = FastAPI(title=settings.app_name, version=settings.version)
api = APIRouter(prefix="/api/v1")


@api.get("/health")
def health() -> dict:
    return {"status": "ok", "app": settings.app_name, "version": settings.version}


app.include_router(api)
