"""Envoi d'emails transactionnels (vérification, récupération).
Pour l'instant : affichage dans les logs + boîte d'envoi en mémoire (tests).
Un fournisseur SMTP/API sera branché plus tard derrière la même fonction."""
import logging
from dataclasses import dataclass

logger = logging.getLogger("elio.email")
# Uvicorn n'affiche pas les logs INFO des loggers applicatifs par défaut :
# on branche un handler dédié pour que les liens soient visibles en développement.
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(levelname)s:     %(message)s"))
    logger.addHandler(_handler)
    logger.setLevel(logging.INFO)


@dataclass
class Email:
    to: str
    subject: str
    body: str


outbox: list[Email] = []


def send_email(to: str, subject: str, body: str) -> None:
    outbox.append(Email(to, subject, body))
    logger.info("EMAIL to=%s subject=%s\n%s", to, subject, body)
