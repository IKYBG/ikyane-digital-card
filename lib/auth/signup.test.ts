import { describe, expect, it } from 'vitest';
import { signupError } from './signup';
const fields = {
  email: ' test@example.com ',
  password: 'sample-password',
  confirmation: 'sample-password',
};
describe('signup validation', () => {
  it('allows email first without requiring later fields', () => {
    expect(signupError(0, { ...fields, password: '', confirmation: '' })).toBe(
      '',
    );
  });
  it.each(['', 'abc', 'a@b', 'a @example.com'])(
    'rejects invalid email %s',
    (email) => {
      expect(signupError(0, { ...fields, email })).not.toBe('');
    },
  );
  it('requires 8 characters before advancing, without trimming passwords', () => {
    expect(signupError(1, { ...fields, password: '1234567' })).not.toBe('');
    expect(signupError(1, { ...fields, password: '1234567 ' })).toBe('');
  });
  it('checks all values again at submission', () => {
    expect(signupError(2, { ...fields, email: '' })).not.toBe('');
    expect(
      signupError(2, { ...fields, password: 'short', confirmation: 'short' }),
    ).not.toBe('');
    expect(
      signupError(2, { ...fields, confirmation: fields.password + ' ' }),
    ).not.toBe('');
    expect(signupError(2, fields)).toBe('');
  });
});
