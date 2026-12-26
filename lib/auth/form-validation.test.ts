import { describe, expect, it } from 'vitest';
import { authFieldErrors } from './form-validation';

const fields = {
  email: 'person@example.com',
  password: 'a',
  confirmPassword: '',
};
describe('authentication field guidance', () => {
  it('accepts existing short login passwords and trims email without changing credentials', () => {
    expect(
      authFieldErrors('login', { ...fields, email: ' person@example.com ' }),
    ).toEqual({});
  });
  it('reports every missing login field together', () => {
    expect(
      Object.keys(
        authFieldErrors('login', {
          email: '',
          password: '',
          confirmPassword: '',
        }),
      ),
    ).toEqual(['email', 'password']);
  });
  it('validates only the email for recovery', () => {
    expect(authFieldErrors('forgot', { ...fields, password: '' })).toEqual({});
    expect(
      authFieldErrors('forgot', { ...fields, email: 'person@' }),
    ).toHaveProperty('email');
  });
  it('requires eight characters and matching confirmation for new passwords', () => {
    expect(authFieldErrors('reset', fields)).toHaveProperty('password');
    expect(
      authFieldErrors('reset', {
        ...fields,
        password: 'long-enough',
        confirmPassword: 'different',
      }),
    ).toHaveProperty('confirmPassword');
    expect(
      authFieldErrors('reset', {
        email: '',
        password: 'long-enough',
        confirmPassword: 'long-enough',
      }),
    ).toEqual({});
  });
});
