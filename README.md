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

Frontend (Angular 22, Node 22+) :
```bash
cd frontend && npm install
npm start          # http://localhost:4200 (les appels /api sont redirigés vers le backend :8000)
npm test -- --watch=false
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

## Frontend (étape 4)
- Design system : tokens dans `frontend/src/styles.scss` (graphite, ivoire, violet discret, accent turquoise), thème clair/sombre mémorisé.
- Pages : connexion, inscription, vérification d'email, mot de passe oublié, réinitialisation.
- Application : layout avec navigation latérale (responsive), accueil, pages « bientôt disponible », 404.
- Interface FR/EN (textes dans `src/app/core/i18n.ts`), jeton JWT ajouté par un intercepteur, routes protégées par guards.
- Le jeton est conservé dans `localStorage` pour l'instant ; un passage en cookie HttpOnly est à prévoir avant la production.
- Nouvelle route backend : `POST /api/v1/auth/resend-verification`.

## Catalogue des assistants (étape 5)
- Table `assistants` (migration `0002`), remplie automatiquement au démarrage de l'API (`app/seed.py`, idempotent, ne touche pas à l'interrupteur `enabled`).
- API (authentification requise) : `GET /api/v1/assistants?category=&q=` et `GET /api/v1/assistants/{slug}`.
- Catégories : `general`, `create`, `knowledge`, `life`. Statut : `available` ou `soon`.
- Frontend : page catalogue (recherche, filtres), page de détail, tableau de bord avec assistants épinglés.
- Textes FR/EN des assistants : `frontend/src/app/core/assistant-copy.ts`.
- **Après une mise à jour, relancez `alembic upgrade head`** pour créer la nouvelle table.
