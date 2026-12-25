export type SignupStep = 0 | 1 | 2;
export type SignupFields = {
  email: string;
  password: string;
  confirmation: string;
};
export function signupError(step: SignupStep, fields: SignupFields): string {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()))
    return 'Saisissez une adresse e-mail valide.';
  if (step > 0 && fields.password.length < 8)
    return 'Choisissez un mot de passe d’au moins 8 caractères.';
  if (step > 1 && fields.password !== fields.confirmation)
    return 'Les mots de passe ne correspondent pas.';
  return '';
}
