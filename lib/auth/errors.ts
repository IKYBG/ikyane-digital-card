export function authErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials'))
    return 'Email ou mot de passe incorrect.';
  if (normalized.includes('email not confirmed'))
    return 'Confirme ton email avant de te connecter.';
  if (normalized.includes('user already registered'))
    return 'Un compte existe déjà avec cet email.';
  if (normalized.includes('password should be'))
    return 'Choisis un mot de passe d’au moins 8 caractères.';
  if (normalized.includes('rate limit'))
    return 'Trop de tentatives. Patiente un instant puis réessaie.';
  return 'Une erreur est survenue. Réessaie dans un instant.';
}
