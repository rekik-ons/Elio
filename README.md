# Elio

**Votre espace d'intelligence personnelle.**
Un écosystème d'assistants IA, unifié, contextuel et évolutif.

> Le bon assistant, le bon contexte, au même endroit.

## Stack
- Frontend : Angular + TypeScript (étape 3)
- Backend : Python + FastAPI
- Base : PostgreSQL (+ pgvector), Redis
- Déploiement : Docker Compose, GitHub Actions

## Démarrage rapide
```bash
cp .env.example .env
docker compose up --build
# API : http://localhost:8000/api/v1/health
```

Sans Docker :
```bash
cd backend && pip install -r requirements.txt
alembic upgrade head   # applique les migrations
uvicorn app.main:app --reload
pytest
```

## Feuille de route
Voir [docs/ROADMAP.md](docs/ROADMAP.md). Chaque étape = un commit/une PR poussée sur GitHub.
Cahier des charges : [docs/CAHIER_DES_CHARGES.md](docs/CAHIER_DES_CHARGES.md).
