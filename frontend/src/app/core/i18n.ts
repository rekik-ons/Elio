import { Injectable, signal } from '@angular/core';

export type Locale = 'fr' | 'en';
const KEY = 'elio.locale';

const fr: Record<string, string> = {
  'hero.title': 'Le bon assistant, le bon contexte, au même endroit.',
  'hero.sub': 'Elio réunit des assistants spécialisés autour d’un contexte que vous contrôlez.',
  'field.email': 'Adresse email',
  'field.password': 'Mot de passe',
  'field.name': 'Nom affiché',
  'field.newPassword': 'Nouveau mot de passe',
  'login.title': 'Se connecter',
  'login.sub': 'Retrouvez votre espace Elio.',
  'login.submit': 'Se connecter',
  'login.forgot': 'Mot de passe oublié ?',
  'login.toRegister': 'Pas encore de compte ?',
  'login.registerLink': 'Créer un compte',
  'register.title': 'Créer votre compte',
  'register.sub': 'Un compte, tous vos assistants.',
  'register.submit': 'Créer mon compte',
  'register.toLogin': 'Déjà inscrit ?',
  'register.loginLink': 'Se connecter',
  'register.doneTitle': 'Vérifiez votre boîte mail',
  'register.doneBody': 'Nous avons envoyé un lien de confirmation à {email}. Ouvrez-le pour activer votre compte.',
  'resend.action': 'Renvoyer l’email de confirmation',
  'resend.done': 'Email de confirmation renvoyé.',
  'verify.loading': 'Confirmation en cours…',
  'verify.okTitle': 'Email confirmé',
  'verify.okBody': 'Votre compte est actif. Vous pouvez vous connecter.',
  'verify.errTitle': 'Lien invalide',
  'verify.errBody': 'Ce lien est invalide ou a expiré. Connectez-vous pour recevoir un nouveau lien.',
  'forgot.title': 'Mot de passe oublié',
  'forgot.sub': 'Entrez votre email : nous vous envoyons un lien de réinitialisation.',
  'forgot.submit': 'Envoyer le lien',
  'forgot.done': 'Si un compte existe pour cette adresse, un email vient d’être envoyé.',
  'reset.title': 'Nouveau mot de passe',
  'reset.sub': 'Choisissez un mot de passe d’au moins 8 caractères.',
  'reset.submit': 'Enregistrer le mot de passe',
  'reset.done': 'Mot de passe mis à jour. Vous pouvez vous connecter.',
  'back.login': 'Retour à la connexion',
  'err.required': 'Ce champ est obligatoire.',
  'err.email': 'Entrez une adresse email valide.',
  'err.minlength': '8 caractères minimum.',
  'err.credentials': 'Email ou mot de passe incorrect.',
  'err.unverified': 'Votre email n’est pas encore confirmé.',
  'err.exists': 'Un compte existe déjà avec cet email.',
  'err.token': 'Ce lien est invalide ou a expiré. Demandez-en un nouveau.',
  'err.suspended': 'Ce compte est suspendu.',
  'err.network': 'Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.',
  'err.rate': 'Trop de tentatives. Patientez un instant avant de réessayer.',
  'err.generic': 'Une erreur est survenue. Réessayez dans un instant.',
  'nav.home': 'Accueil',
  'nav.assistants': 'Assistants',
  'nav.library': 'Ma bibliothèque',
  'nav.memory': 'Ma mémoire',
  'nav.history': 'Historique',
  'nav.settings': 'Paramètres',
  'nav.menu': 'Ouvrir le menu',
  'nav.close': 'Fermer le menu',
  'nav.main': 'Navigation principale',
  'top.search': 'Rechercher',
  'top.theme': 'Changer de thème',
  'top.logout': 'Se déconnecter',
  'home.greeting': 'Bonjour, {name}',
  'home.prompt': 'Que souhaitez-vous faire ?',
  'home.placeholder': 'Rédiger un email, résumer un document, préparer un voyage…',
  'home.hint': 'Les assistants arrivent bientôt. Cette zone deviendra votre point de départ.',
  'soon.title': 'Bientôt disponible',
  'soon.body': 'Cette section est en préparation.',
  'notfound.title': 'Page introuvable',
  'notfound.body': 'L’adresse demandée n’existe pas.',
  'notfound.back': 'Retour à l’accueil',
  'loading': 'Chargement…',
};

const en: Record<string, string> = {
  'hero.title': 'The right assistant, the right context, in one place.',
  'hero.sub': 'Elio brings specialised assistants together around a context you control.',
  'field.email': 'Email address',
  'field.password': 'Password',
  'field.name': 'Display name',
  'field.newPassword': 'New password',
  'login.title': 'Sign in',
  'login.sub': 'Pick up where you left off in Elio.',
  'login.submit': 'Sign in',
  'login.forgot': 'Forgot your password?',
  'login.toRegister': 'No account yet?',
  'login.registerLink': 'Create an account',
  'register.title': 'Create your account',
  'register.sub': 'One account, all your assistants.',
  'register.submit': 'Create my account',
  'register.toLogin': 'Already registered?',
  'register.loginLink': 'Sign in',
  'register.doneTitle': 'Check your inbox',
  'register.doneBody': 'We sent a confirmation link to {email}. Open it to activate your account.',
  'resend.action': 'Resend the confirmation email',
  'resend.done': 'Confirmation email sent again.',
  'verify.loading': 'Confirming…',
  'verify.okTitle': 'Email confirmed',
  'verify.okBody': 'Your account is active. You can sign in.',
  'verify.errTitle': 'Invalid link',
  'verify.errBody': 'This link is invalid or has expired. Sign in to get a new one.',
  'forgot.title': 'Forgot your password',
  'forgot.sub': 'Enter your email and we will send you a reset link.',
  'forgot.submit': 'Send the link',
  'forgot.done': 'If an account exists for this address, an email has just been sent.',
  'reset.title': 'New password',
  'reset.sub': 'Choose a password of at least 8 characters.',
  'reset.submit': 'Save the password',
  'reset.done': 'Password updated. You can sign in.',
  'back.login': 'Back to sign in',
  'err.required': 'This field is required.',
  'err.email': 'Enter a valid email address.',
  'err.minlength': 'At least 8 characters.',
  'err.credentials': 'Incorrect email or password.',
  'err.unverified': 'Your email is not confirmed yet.',
  'err.exists': 'An account already exists with this email.',
  'err.token': 'This link is invalid or has expired. Request a new one.',
  'err.suspended': 'This account is suspended.',
  'err.network': 'Cannot reach the server. Check your connection and try again.',
  'err.rate': 'Too many attempts. Wait a moment before trying again.',
  'err.generic': 'Something went wrong. Try again in a moment.',
  'nav.home': 'Home',
  'nav.assistants': 'Assistants',
  'nav.library': 'My library',
  'nav.memory': 'My memory',
  'nav.history': 'History',
  'nav.settings': 'Settings',
  'nav.menu': 'Open menu',
  'nav.close': 'Close menu',
  'nav.main': 'Main navigation',
  'top.search': 'Search',
  'top.theme': 'Switch theme',
  'top.logout': 'Sign out',
  'home.greeting': 'Hello, {name}',
  'home.prompt': 'What would you like to do?',
  'home.placeholder': 'Draft an email, summarise a document, plan a trip…',
  'home.hint': 'Assistants are coming soon. This area will become your starting point.',
  'soon.title': 'Coming soon',
  'soon.body': 'This section is being built.',
  'notfound.title': 'Page not found',
  'notfound.body': 'The requested address does not exist.',
  'notfound.back': 'Back to home',
  'loading': 'Loading…',
};

export const DICTS: Record<Locale, Record<string, string>> = { fr, en };

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'fr' || saved === 'en') return saved;
  } catch { /* stockage indisponible */ }
  return typeof navigator !== 'undefined' && navigator.language?.startsWith('en') ? 'en' : 'fr';
}

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly locale = signal<Locale>(initialLocale());

  t(key: string, params: Record<string, string> = {}): string {
    const text = DICTS[this.locale()][key] ?? DICTS.fr[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, k: string) => params[k] ?? '');
  }

  setLocale(locale: string): void {
    if (locale !== 'fr' && locale !== 'en') return; // l'arabe viendra avec le support RTL
    this.locale.set(locale);
    document.documentElement.lang = locale;
    try { localStorage.setItem(KEY, locale); } catch { /* ignoré */ }
  }
}
