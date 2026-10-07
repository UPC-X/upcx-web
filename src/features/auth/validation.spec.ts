import { describe, expect, it } from 'vitest';
import { institutionalEmailError, passwordError } from './validation';

describe('institutional email', () => {
  it.each(['u202012345@upc.edu.pe', ' Student.Name@UPC.EDU.PE ', 'student+test@upc.edu.pe'])(
    'accepts %s',
    (email) => {
      expect(institutionalEmailError(email)).toBe('');
    },
  );
  it.each([
    'student@gmail.com',
    'student@upc.edu.pe.evil.test',
    'student@alumnos.upc.edu.pe',
    '@upc.edu.pe',
    'student name@upc.edu.pe',
    'á@upc.edu.pe',
    'a'.repeat(244) + '@upc.edu.pe',
  ])('rejects %s', (email) => {
    expect(institutionalEmailError(email)).toBe('auth.errors.institutionalEmail');
  });
  it('requires a value', () =>
    expect(institutionalEmailError(' ')).toBe('auth.errors.emailRequired'));
});

describe('password constraints match the API', () => {
  it('requires passwords', () => expect(passwordError('')).toBe('auth.errors.passwordRequired'));
  it('enforces twelve characters on creation, not on existing credentials', () => {
    expect(passwordError('short', true)).toBe('auth.errors.passwordLength');
    expect(passwordError('short')).toBe('');
    expect(passwordError('long-password', true)).toBe('');
  });
  it('counts UTF-8 bytes, not only characters', () => {
    expect(passwordError('é'.repeat(36), true)).toBe('');
    expect(passwordError('é'.repeat(37), true)).toBe('auth.errors.passwordBytes');
    expect(passwordError('a'.repeat(73))).toBe('auth.errors.passwordBytes');
  });
});
