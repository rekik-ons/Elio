# ELIO — Cahier des charges (v1.0, 20 décembre 2026)

Plateforme web personnelle tout-en-un intégrant plusieurs assistants IA spécialisés,
avec bibliothèque et mémoire personnelles contrôlées par l'utilisateur.
Nom de travail : **Elio** (disponibilité nom/domaine/marque à vérifier).

## Principes
Assistant d'abord · Contexte contrôlé · Traçabilité (sources citées) · Human-in-the-loop · Modularité · Pas de fausse certitude.

## Rôles
Visiteur, Utilisateur, Administrateur, Support (V2). Un utilisateur n'accède qu'à ses ressources ;
l'admin n'a pas accès par défaut au contenu privé ; opérations admin journalisées.

## Assistants
Général (orchestrateur) · Écriture · Recherche & Vérification · Documents & PDF · Apprentissage ·
Carrière · Achats & Décisions · Voyage · Communication & Langues.

## Modules transverses
Compte/profil · Bibliothèque · Mémoire · Historique · Notifications · Abonnement/quotas.

## Stack
Angular, FastAPI, PostgreSQL + pgvector, Redis + Celery, stockage S3, Model Gateway multi-fournisseurs,
Sentry, Docker, CI/CD.

## Sécurité
Argon2id, HTTPS, CSRF/XSS/SSRF, rate limiting, validation des fichiers, isolation stricte par utilisateur,
prompt injection (contenus importés = données non fiables), outils désactivés par défaut.

## Critères d'acceptation clés
AC-01 compte · AC-02 isolation · AC-03 routage · AC-04 streaming annulable · AC-05 upload privé ·
AC-06 RAG cité · AC-07 mémoire contrôlable · AC-08 historique · AC-09 quotas · AC-10 admin.

> Le document complet d'origine (sections 1 à 18 + annexes) peut être ajouté tel quel dans ce dossier.
