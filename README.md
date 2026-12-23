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

Frontend (Angular 22 ; **Node.js 22.22.3+ ou 24.15.0+ requis**, vérifiez avec `node -v`) :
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

## Conversations et IA (étape 6)
- Tables `conversations` et `messages` (migration `0003`). Une conversation n'est visible que par son propriétaire (404 sinon).
- API : `GET/POST /api/v1/conversations`, `GET/PATCH/DELETE /api/v1/conversations/{id}`, `POST /api/v1/conversations/{id}/messages` (réponse en streaming SSE : évènements `start`, `delta`, `done`, `error`).
- Annulation : si le client coupe la connexion, le texte déjà reçu est conservé (statut `cancelled`).
- **Model Gateway** (`backend/app/ai/gateway.py`) : interface unique vers les fournisseurs.
  - `mock` (défaut) : réponses de démonstration, aucune clé requise, rien n'est envoyé à l'extérieur.
  - `openai_compat` : OpenAI, Gemini (endpoint compatible), OpenRouter, Ollama… Voir `.env.example`.
- Seul l'assistant général est disponible ; les autres répondent 409 tant qu'ils ne sont pas activés.
- Prompts versionnés dans `backend/app/ai/prompts.py`.
- Limites connues : pas encore de quotas, de routage d'intention, de rendu Markdown ni de bouton « régénérer » (étape 7).
- **Après mise à jour : `alembic upgrade head`**, puis redémarrer l'API (l'assistant général passe en « disponible » au démarrage).

## Démarrage local sous Windows (PowerShell)
```powershell
# Terminal 1 : backend
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env        # SQLite par défaut, aucune base à installer
alembic upgrade head
uvicorn app.main:app --reload

# Terminal 2 : frontend
cd frontend
npm install
npm start                      # http://localhost:4200
```
Le fichier `backend/.env` est lu automatiquement (il est ignoré par git). Les variables d'environnement du terminal restent prioritaires.
Les emails (confirmation, mot de passe oublié) s'affichent dans le terminal du backend : cherchez `EMAIL to=`.

## Quotas, intentions, historique (étape 7)
- **Quotas** : limites journalières (UTC) par plan, appliquées côté serveur avant tout appel à l'IA (HTTP 429 + `Retry-After`). Configurables dans `.env` (`QUOTA_*`). Un message refusé n'est pas enregistré ; un appel qui échoue sans produire de texte n'est pas comptabilisé. Une régénération compte comme un message.
- **Consommation** : table `usage_records` ; tokens réels si le fournisseur les donne, sinon estimés (≈ 4 caractères par token, signalé). Coût renseigné seulement si `AI_PRICE_*` est configuré. API : `GET /api/v1/usage/summary` et `/usage/records`.
- **Routeur d'intention** (`backend/app/ai/intent.py`) : heuristique par mots-clés FR/EN. Sur le premier message d'une conversation générale, l'API envoie un évènement `suggestion` si un autre assistant convient mieux ; rien n'est jamais imposé. `POST /api/v1/assistants/route` expose la même logique. À remplacer par un classifieur plus fin quand l'évaluation IA (étape 12) en montrera le besoin.
- **Historique** : recherche (titres et contenus), épingler, renommer, archiver, supprimer avec confirmation, export Markdown. Le PDF viendra avec le module d'export.
- **Régénérer / réessayer** : `POST /api/v1/conversations/{id}/regenerate`.
- **Paramètres** : profil, langue, thème, consommation du jour.
- Après mise à jour : `pip install -r requirements.txt` puis `alembic upgrade head`.
