export function authErrorMessage(
  error: unknown,
  action: 'login' | 'signup' | 'forgot' | 'resend' = 'login',
) {
  const message = error instanceof Error ? error.message : '';
  const normalized = message.toLowerCase();
  if (action === 'forgot') {
    const auth = error as { status?: number; code?: string } | null;
    if (
      auth?.status === 429 ||
      normalized.includes('rate limit') ||
      auth?.code === 'over_email_send_rate_limit'
    )
      return 'Trop de demandes. Utilisez le dernier e-mail reçu ou patientez avant de réessayer.';
    if (
      auth?.code === 'email_address_not_authorized' ||
      normalized.includes('email address not authorized') ||
      normalized.includes('error sending recovery email')
    )
      return 'Le service d’envoi n’a pas pu délivrer l’e-mail de réinitialisation. Réessayez plus tard.';
  }
  if (normalized.includes('invalid login credentials'))
    return 'E-mail ou mot de passe incorrect.';
  if (normalized.includes('email not confirmed'))
    return 'Confirmez votre e-mail avant de vous connecter.';
  if (normalized.includes('user already registered'))
    return 'Un compte existe déjà avec cet e-mail.';
  if (normalized.includes('password should be'))
    return 'Choisissez un mot de passe d’au moins 8 caractères.';
  if (normalized.includes('rate limit'))
    return 'Trop de tentatives. Patientez un instant puis réessayez.';
  const context = {
    login: 'Connexion impossible.',
    signup: 'Création du compte non confirmée.',
    forgot: 'Envoi du lien de réinitialisation non confirmé.',
    resend: 'Impossible de confirmer le nouvel envoi de l’e-mail.',
  };
  return context[action] + ' Vérifiez votre connexion, puis réessayez.';
}
