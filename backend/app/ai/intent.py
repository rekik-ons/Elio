"""Détection d'intention par mots-clés (FR/EN).

Choix assumé : une heuristique gratuite, instantanée et prévisible. Elle propose un assistant,
sans jamais imposer de transfert. Elle pourra être remplacée par un classifieur LLM derrière
la même fonction `classify`, et sera mesurée avec une matrice de confusion (spec §8.5).
"""
import re
import unicodedata
from dataclasses import dataclass

SUGGESTION_THRESHOLD = 0.6

# Fragments de regex appliqués au texte sans accents ni majuscules ; \b au début = correspondance sur le début du mot.
KEYWORDS: dict[str, list[str]] = {
    "writing": [r"redig", r"redac", r"ecri(re|s|vez)\b", r"reecri", r"corrig", r"orthograph", r"grammaire", r"\be-?mail", r"courriel", r"lettre\b", r"rapport\b", r"article\b", r"paragraph", r"rewrite", r"proofread", r"\bdraft", r"\bwrite\b", r"essay"],
    "communication": [r"traduis", r"traduc", r"translat", r"en (anglais|francais|arabe)", r"in (english|french|arabic)", r"reply to", r"repond(re|s)\b", r"whatsapp", r"conversation"],
    "research": [r"recherch", r"\bcherche", r"\bsources?\b", r"verifi", r"fact.?check", r"statistiq", r"actualit", r"\betude", r"research", r"look up", r"\bnews\b", r"\bverify"],
    "documents": [r"\bpdf\b", r"document", r"contrat", r"fichier", r"\bdocx", r"\bscan", r"facture", r"invoice", r"contract\b", r"\bocr\b", r"ce fichier"],
    "learning": [r"\bcours\b", r"apprend", r"apprentissage", r"revis", r"examen", r"\bqcm\b", r"flashcard", r"exercice", r"etudiant", r"\bquiz", r"\bstudy", r"\blearn", r"\bexam\b", r"homework", r"lesson", r"derivee", r"explique.moi"],
    "career": [r"\bcv\b", r"curriculum", r"entretien d", r"embauch", r"candidature", r"lettre de motivation", r"offre d.emploi", r"recrut", r"carriere", r"cover letter", r"job (offer|interview)", r"\binterview", r"\bcareer", r"hiring"],
    "decisions": [r"\bacheter", r"\bachat", r"compar", r"\bbudget", r"\bprix\b", r"meilleur", r"vaut.il", r"\bchoisir", r"quel (ordinateur|telephone|modele|produit)", r"\bbuy\b", r"\bprice", r"\bversus\b", r"\bvs\b", r"worth it", r"which (laptop|phone)"],
    "travel": [r"voyag", r"vacances", r"itineraire", r"billet d.avion", r"\bvol\b", r"\bhotel", r"destination", r"\bvisa\b", r"sejour", r"week.?end", r"\btrip\b", r"\btravel", r"flight", r"itinerary", r"vacation", r"holiday"],
}
_COMPILED = {slug: [re.compile(p) for p in pats] for slug, pats in KEYWORDS.items()}


@dataclass(frozen=True)
class Intent:
    slug: str
    confidence: float


def normalize(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text.lower().replace("’", "'"))
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def classify(text: str) -> Intent:
    t = normalize(text)
    scores = {slug: sum(1 for p in pats if p.search(t)) for slug, pats in _COMPILED.items()}
    best = max(scores.values(), default=0)
    if best == 0:
        return Intent("general", 0.5)
    leaders = [slug for slug, n in scores.items() if n == best]
    if len(leaders) > 1:  # ambigu : on ne propose rien plutôt que de se tromper
        return Intent("general", 0.4)
    return Intent(leaders[0], min(0.95, 0.45 + 0.2 * best))
