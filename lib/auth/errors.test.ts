import { expect, it } from 'vitest';
import { authErrorMessage } from './errors';

it('identifies the attempted action without exposing raw service errors', () => {
  const err = new Error('internal response');
  expect(authErrorMessage(err, 'forgot')).toContain('réinitialisation');
  expect(authErrorMessage(err, 'signup')).toContain('Création du compte');
  expect(authErrorMessage(err, 'login')).toContain('Connexion impossible');
  expect(authErrorMessage(err, 'resend')).not.toContain('internal response');
});
it('keeps actionable server responses specific', () => {
  expect(authErrorMessage(new Error('Invalid login credentials'))).toBe(
    'E-mail ou mot de passe incorrect.',
  );
});
it('distinguishes mail delivery and throttling from a network failure', () => {
  expect(authErrorMessage({ status: 429 }, 'forgot')).toContain(
    'Trop de demandes',
  );
  expect(
    authErrorMessage({ code: 'email_address_not_authorized' }, 'forgot'),
  ).toContain('service d’envoi');
});
