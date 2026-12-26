export type AuthField = 'email' | 'password' | 'confirmPassword';
export type AuthFields = Record<AuthField, string>;
export type AuthErrors = Partial<Record<AuthField, string>>;

/** Local guidance only; authentication remains the server's responsibility. */
export function authFieldErrors(
  mode: 'login' | 'signup' | 'forgot' | 'reset',
  fields: AuthFields,
): AuthErrors {
  const errors: AuthErrors = {};
  if (
    mode !== 'reset' &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())
  )
    errors.email = 'Saisissez une adresse e-mail valide.';
  if (mode !== 'forgot') {
    if (!fields.password) errors.password = 'Saisissez votre mot de passe.';
    else if (mode !== 'login' && fields.password.length < 8)
      errors.password = 'Choisissez un mot de passe d’au moins 8 caractères.';
  }
  if (mode === 'signup' || mode === 'reset') {
    if (!fields.confirmPassword)
      errors.confirmPassword = 'Confirmez votre mot de passe.';
    else if (fields.password !== fields.confirmPassword)
      errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
  }
  return errors;
}
