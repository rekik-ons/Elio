import { Locale } from './i18n';

export interface AssistantCopy {
  name: string;
  description: string;
  capabilities: string[];
  examples: string[];
}

/** Textes affichés des assistants, par langue. Le backend fournit les valeurs FR par défaut. */
export const ASSISTANT_COPY: Record<Locale, Record<string, AssistantCopy>> = {
  fr: {
    general: {
      name: 'Assistant général',
      description: 'Posez votre question : Elio comprend votre demande et vous oriente vers le bon assistant.',
      capabilities: ['Détecte ce dont vous avez besoin et propose le bon assistant', 'Ne pose une question que si la réponse change le résultat', 'N’utilise votre mémoire que si vous l’avez autorisée'],
      examples: ['Aide-moi à organiser ma semaine', 'Quelle différence entre un prêt et un crédit-bail ?', 'Je dois écrire à mon propriétaire, par où commencer ?'],
    },
    writing: {
      name: 'Écriture & Création',
      description: 'Rédigez, réécrivez et corrigez emails, lettres, rapports et publications.',
      capabilities: ['Rédige selon le ton, la longueur et le public visé', 'Propose plusieurs variantes avant export', 'N’invente ni faits ni références'],
      examples: ['Rédige un email pour demander un report de réunion', 'Réécris ce paragraphe en ton plus direct', 'Corrige mon texte sans changer le sens'],
    },
    communication: {
      name: 'Communication & Langues',
      description: 'Traduisez, adaptez le ton et répondez avec justesse, en français, anglais ou arabe.',
      capabilities: ['Traduit en tenant compte du contexte et du registre', 'Résume une conversation que vous collez', 'Explique vos erreurs de langue et propose des exercices'],
      examples: ['Traduis ce message en anglais, ton professionnel', 'Résume cette conversation en trois points', 'Propose une réponse cordiale mais ferme'],
    },
    research: {
      name: 'Recherche & Vérification',
      description: 'Explorez un sujet, comparez des sources datées et séparez faits et hypothèses.',
      capabilities: ['Découpe une question en sous-questions', 'Affiche titre, date, lien et passage de chaque source', 'Distingue faits vérifiés, interprétations et hypothèses'],
      examples: ['Où en est la recherche sur les batteries sodium-ion ?', 'Vérifie cette statistique et donne les sources', 'Compare deux points de vue sur le télétravail'],
    },
    documents: {
      name: 'Documents & PDF',
      description: 'Importez vos documents, résumez-les et interrogez-les avec citations des pages.',
      capabilities: ['Résume, extrait dates, personnes et montants', 'Répond avec la page ou la section source', 'Compare deux versions d’un document'],
      examples: ['Résume ce contrat en dix lignes', 'Quelle est la date limite de préavis ?', 'Quelles différences entre ces deux versions ?'],
    },
    learning: {
      name: 'Apprentissage & Études',
      description: 'Comprenez un cours, créez fiches, flashcards et QCM, et suivez votre progression.',
      capabilities: ['Explique selon le niveau choisi, avec exemples', 'Génère fiches, flashcards et QCM depuis vos supports', 'Explique vos erreurs au lieu de donner la solution'],
      examples: ['Explique la dérivée comme si j’avais 15 ans', 'Fais-moi un QCM sur ce chapitre', 'Crée un plan de révision sur trois semaines'],
    },
    career: {
      name: 'Carrière',
      description: 'Améliorez votre CV, comparez-le à une offre et préparez vos entretiens.',
      capabilities: ['Extrait compétences, expériences et mots-clés de votre CV', 'Compare votre CV à une offre avec un score transparent', 'N’invente aucune expérience ni diplôme'],
      examples: ['Adapte mon CV à cette offre', 'Prépare-moi à un entretien de développeur junior', 'Rédige une lettre de motivation à partir de mon CV'],
    },
    decisions: {
      name: 'Achats & Décisions',
      description: 'Comparez des options selon vos critères et obtenez une matrice de décision claire.',
      capabilities: ['Construit une fiche de besoin : budget, usage, contraintes', 'Compare les options dans un tableau pondéré', 'Date et source chaque donnée de marché'],
      examples: ['Compare ces deux ordinateurs portables pour étudier', 'Quels sont les coûts cachés de cet abonnement ?', 'Aide-moi à choisir entre deux offres'],
    },
    travel: {
      name: 'Voyage',
      description: 'Construisez un dossier de voyage et un itinéraire jour par jour, ajustable.',
      capabilities: ['Crée un itinéraire par jour selon budget et envies', 'Estime les temps de déplacement', 'Ne réserve ni ne paie jamais sans votre accord'],
      examples: ['Prépare quatre jours à Lisbonne avec un petit budget', 'Que faut-il vérifier avant de partir au Japon ?', 'Réorganise l’itinéraire du jour 2'],
    },
  },
  en: {
    general: {
      name: 'General assistant',
      description: 'Ask anything: Elio understands your request and points you to the right assistant.',
      capabilities: ['Detects what you need and suggests the right assistant', 'Only asks a question when the answer changes the result', 'Only uses your memory if you allowed it'],
      examples: ['Help me plan my week', 'What is the difference between a loan and a lease?', 'I need to write to my landlord, where do I start?'],
    },
    writing: {
      name: 'Writing & Creation',
      description: 'Write, rewrite and proofread emails, letters, reports and posts.',
      capabilities: ['Writes to the tone, length and audience you choose', 'Offers several variants before export', 'Never invents facts or references'],
      examples: ['Write an email asking to move a meeting', 'Rewrite this paragraph in a more direct tone', 'Proofread my text without changing its meaning'],
    },
    communication: {
      name: 'Communication & Languages',
      description: 'Translate, adapt your tone and reply with the right nuance, in French, English or Arabic.',
      capabilities: ['Translates with context and register in mind', 'Summarises a conversation you paste', 'Explains your language mistakes and suggests exercises'],
      examples: ['Translate this message into French, professional tone', 'Summarise this conversation in three points', 'Suggest a reply that is warm but firm'],
    },
    research: {
      name: 'Research & Fact-checking',
      description: 'Explore a topic, compare dated sources and separate facts from hypotheses.',
      capabilities: ['Breaks a question into sub-questions', 'Shows title, date, link and passage for each source', 'Separates verified facts, interpretations and hypotheses'],
      examples: ['Where does sodium-ion battery research stand?', 'Check this statistic and give the sources', 'Compare two views on remote work'],
    },
    documents: {
      name: 'Documents & PDF',
      description: 'Import your documents, summarise them and query them with page citations.',
      capabilities: ['Summarises and extracts dates, people and amounts', 'Answers with the source page or section', 'Compares two versions of a document'],
      examples: ['Summarise this contract in ten lines', 'What is the notice deadline?', 'What differs between these two versions?'],
    },
    learning: {
      name: 'Learning & Study',
      description: 'Understand a course, create notes, flashcards and quizzes, and track your progress.',
      capabilities: ['Explains at the level you choose, with examples', 'Generates notes, flashcards and quizzes from your material', 'Explains your mistakes instead of handing over the answer'],
      examples: ['Explain derivatives as if I were 15', 'Quiz me on this chapter', 'Build a three-week revision plan'],
    },
    career: {
      name: 'Career',
      description: 'Improve your CV, compare it to a job offer and prepare for interviews.',
      capabilities: ['Extracts skills, experience and keywords from your CV', 'Compares your CV to an offer with a transparent score', 'Never invents experience or qualifications'],
      examples: ['Tailor my CV to this job offer', 'Prepare me for a junior developer interview', 'Write a cover letter from my CV'],
    },
    decisions: {
      name: 'Shopping & Decisions',
      description: 'Compare options against your criteria and get a clear decision matrix.',
      capabilities: ['Builds a needs sheet: budget, use, constraints', 'Compares options in a weighted table', 'Dates and sources every market figure'],
      examples: ['Compare these two laptops for studying', 'What are the hidden costs of this subscription?', 'Help me choose between two offers'],
    },
    travel: {
      name: 'Travel',
      description: 'Build a trip file and an adjustable day-by-day itinerary.',
      capabilities: ['Creates a daily itinerary from your budget and tastes', 'Estimates travel times', 'Never books or pays without your approval'],
      examples: ['Plan four days in Lisbon on a small budget', 'What should I check before travelling to Japan?', 'Rearrange day 2 of the itinerary'],
    },
  },
};

export function copyFor(locale: Locale, slug: string): AssistantCopy | undefined {
  return ASSISTANT_COPY[locale][slug];
}
