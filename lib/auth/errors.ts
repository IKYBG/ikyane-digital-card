export function authErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const normalized = message.toLowerCase();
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
  return 'Une erreur est survenue. Réessayez dans un instant.';
}
