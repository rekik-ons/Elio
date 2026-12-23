"""Catalogue initial des assistants (idempotent : peut être relancé sans risque)."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Assistant

ASSISTANTS = [
    dict(slug="general", name="Assistant général", category="general", accent="#6C5CE7", status="available",
         description="Posez votre question : Elio comprend votre demande et vous oriente vers le bon assistant."),
    dict(slug="writing", name="Écriture & Création", category="create", accent="#E8A33D",
         description="Rédigez, réécrivez et corrigez emails, lettres, rapports et publications."),
    dict(slug="communication", name="Communication & Langues", category="create", accent="#E26D8A",
         description="Traduisez, adaptez le ton et répondez avec justesse, en français, anglais ou arabe."),
    dict(slug="research", name="Recherche & Vérification", category="knowledge", accent="#4F7CF0",
         description="Explorez un sujet, comparez des sources datées et séparez faits et hypothèses."),
    dict(slug="documents", name="Documents & PDF", category="knowledge", accent="#1FC8B4",
         description="Importez vos documents, résumez-les et interrogez-les avec citations des pages."),
    dict(slug="learning", name="Apprentissage & Études", category="knowledge", accent="#7BB661",
         description="Comprenez un cours, créez fiches, flashcards et QCM, et suivez votre progression."),
    dict(slug="career", name="Carrière", category="life", accent="#EF6C4D",
         description="Améliorez votre CV, comparez-le à une offre et préparez vos entretiens."),
    dict(slug="decisions", name="Achats & Décisions", category="life", accent="#7C8AA5",
         description="Comparez des options selon vos critères et obtenez une matrice de décision claire."),
    dict(slug="travel", name="Voyage", category="life", accent="#38B6E8",
         description="Construisez un dossier de voyage et un itinéraire jour par jour, ajustable."),
]


def seed_assistants(db: Session) -> int:
    """Crée ou met à jour le catalogue. Ne touche pas à `enabled` (réglé par l'admin)."""
    changed = 0
    for order, data in enumerate(ASSISTANTS):
        row = db.scalar(select(Assistant).where(Assistant.slug == data["slug"]))
        if row is None:
            db.add(Assistant(sort_order=order, **data))
            changed += 1
            continue
        for key, value in {**data, "sort_order": order}.items():
            setattr(row, key, value)
    db.commit()
    return changed
