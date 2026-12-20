"""Envoi d'emails transactionnels (vérification, récupération).
Pour l'instant : affichage dans les logs + boîte d'envoi en mémoire (tests).
Un fournisseur SMTP/API sera branché plus tard derrière la même fonction."""
import logging
from dataclasses import dataclass

logger = logging.getLogger("elio.email")


@dataclass
class Email:
    to: str
    subject: str
    body: str


outbox: list[Email] = []


def send_email(to: str, subject: str, body: str) -> None:
    outbox.append(Email(to, subject, body))
    logger.info("EMAIL to=%s subject=%s\n%s", to, subject, body)
