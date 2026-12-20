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

## API d'authentification (étape 3)
| Méthode | Route | Rôle |
|---|---|---|
| POST | `/api/v1/auth/register` | Créer un compte (email de vérification) |
| POST | `/api/v1/auth/verify-email` | Activer le compte avec le jeton reçu |
| POST | `/api/v1/auth/login` | Obtenir un jeton d'accès (JWT) |
| POST | `/api/v1/auth/logout` | Déconnexion (le client supprime son jeton) |
| POST | `/api/v1/auth/forgot-password` | Demander un lien de réinitialisation |
| POST | `/api/v1/auth/reset-password` | Définir un nouveau mot de passe (lien à usage unique) |
| GET/PATCH | `/api/v1/users/me` | Lire / modifier son profil |

Documentation interactive : http://localhost:8000/docs.
En développement, les emails sont affichés dans les logs du backend (aucun SMTP configuré).
Important : définir un `SECRET_KEY` long et aléatoire en production.
