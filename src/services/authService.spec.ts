import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TERMS_VERSION } from '@/features/auth/terms';
import { ApiError, apiRequest, resetRuntimeConfigForTests } from './apiClient';
import {
  authService,
  restoreSession,
  currentStudent,
  recoveryChallenge,
  termsPrompt,
  verificationChallenge,
} from './authService';

const fetcher = vi.fn();
const ok = (data: unknown) => ({ ok: true, json: async () => data });

beforeEach(() => {
  fetcher.mockReset().mockResolvedValueOnce(ok({ apiBase: '' }));
  vi.stubGlobal('fetch', fetcher);
  currentStudent.value = null;
  verificationChallenge.value = null;
  recoveryChallenge.value = null;
  termsPrompt.value = false;
  localStorage.clear();
});
afterEach(() => {
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});

describe('the current terms', () => {
  const student = { id: 'student-id', name: 'Student', email: 'student@upc.edu.pe' };
  it('come up when a session starts without them, and only then', async () => {
    fetcher.mockResolvedValueOnce(ok({ ...student, terms_accepted: false }));
    await restoreSession();
    expect(termsPrompt.value).toBe(true);
    termsPrompt.value = false;
    await restoreSession();
    expect(termsPrompt.value).toBe(false);
  });
  it('stay away from a student who already accepted them or an API that does not say', async () => {
    fetcher.mockResolvedValueOnce(ok({ ...student, terms_accepted: true }));
    await restoreSession();
    expect(termsPrompt.value).toBe(false);
    currentStudent.value = null;
    fetcher.mockResolvedValueOnce(ok(student));
    await restoreSession();
    expect(termsPrompt.value).toBe(false);
  });
  it('are accepted with the version this build shows', async () => {
    currentStudent.value = { ...student, terms_accepted: false };
    termsPrompt.value = true;
    fetcher.mockResolvedValueOnce(ok({ message: 'OK' }));
    await authService.acceptTerms();
    expect(fetcher.mock.calls[1]?.[0]).toBe('/api/me/terms');
    expect(JSON.parse((fetcher.mock.calls[1]?.[1] as RequestInit).body as string)).toEqual({
      version: TERMS_VERSION,
    });
    expect(currentStudent.value?.terms_accepted).toBe(true);
    expect(termsPrompt.value).toBe(false);
  });
  it('come back when the API refuses an action for them', async () => {
    currentStudent.value = { ...student, terms_accepted: true };
    fetcher.mockResolvedValueOnce({
      ok: false,
      status: 403,
      headers: new Headers(),
      json: async () => ({ message: 'Terms', code: 'terms.acceptance_required' }),
    });
    await expect(apiRequest('/listings', { method: 'POST' })).rejects.toThrow('Terms');
    expect(currentStudent.value?.terms_accepted).toBe(false);
    expect(termsPrompt.value).toBe(true);
  });
});

describe('closing the account', () => {
  it('requests the code and then ends the session', async () => {
    currentStudent.value = { id: 'student-id', name: 'Student', email: 'student@upc.edu.pe' };
    fetcher.mockResolvedValueOnce(ok({ challengeId: 'deletion-id' }));
    await expect(authService.requestDeletionCode()).resolves.toBe('deletion-id');
    expect(fetcher.mock.calls[1]?.[0]).toBe('/api/me/deletion/code');
    fetcher.mockResolvedValueOnce(ok({ message: 'OK' }));
    await authService.deleteAccount('deletion-id', '123456');
    expect(fetcher.mock.calls[2]?.[0]).toBe('/api/me/deletion');
    expect(JSON.parse((fetcher.mock.calls[2]?.[1] as RequestInit).body as string)).toEqual({
      challengeId: 'deletion-id',
      code: '123456',
    });
    expect(currentStudent.value).toBeNull();
  });
  it('keeps the session when the code is refused', async () => {
    currentStudent.value = { id: 'student-id', name: 'Student', email: 'student@upc.edu.pe' };
    fetcher.mockResolvedValueOnce({
      ok: false,
      status: 400,
      headers: new Headers(),
      json: async () => ({ message: 'Wrong', code: 'auth.code_invalid' }),
    });
    await expect(authService.deleteAccount('deletion-id', '123456')).rejects.toThrow('Wrong');
    expect(currentStudent.value?.id).toBe('student-id');
  });
});

describe('authService uses the existing cookie-based client', () => {
  it('registers with the required name and holds the verification challenge in memory', async () => {
    fetcher.mockResolvedValueOnce(ok({ challengeId: 'verification-id' }));
    const payload = { name: 'Student', email: 'student@upc.edu.pe', password: 'long-password' };
    await authService.register(payload);
    expect(fetcher.mock.calls[1]?.[0]).toBe('/api/auth/register');
    const init = fetcher.mock.calls[1]?.[1] as RequestInit;
    expect(JSON.parse(init.body as string)).toEqual(payload);
    expect(init.credentials).toBe('include');
    expect(verificationChallenge.value?.challengeId).toBe('verification-id');
    expect(localStorage.length).toBe(0);
  });
  it('reads the student after login without persisting tokens', async () => {
    fetcher
      .mockResolvedValueOnce(ok({ message: 'OK', accessToken: 'must-not-store' }))
      .mockResolvedValueOnce(
        ok({ id: 'student-id', name: 'Student', email: 'student@upc.edu.pe' }),
      );
    await authService.login({ email: 'student@upc.edu.pe', password: 'long-password' });
    expect(fetcher.mock.calls.slice(1).map((call) => call[0])).toEqual([
      '/api/auth/login',
      '/api/auth/me',
    ]);
    expect(currentStudent.value?.id).toBe('student-id');
    expect(localStorage.length).toBe(0);
    for (const call of fetcher.mock.calls.slice(1)) {
      const init = call[1] as RequestInit;
      expect(init.credentials).toBe('include');
      expect(new Headers(init.headers).has('Authorization')).toBe(false);
    }
  });
  it('recovers via the real six-digit challenge contract and discards it on success', async () => {
    fetcher
      .mockResolvedValueOnce(ok({ challengeId: 'recovery-id' }))
      .mockResolvedValueOnce(ok({ message: 'OK' }));
    await authService.requestRecovery('student@upc.edu.pe');
    expect(recoveryChallenge.value?.expiresAt).toBeGreaterThan(Date.now());
    await authService.resetPassword('123456', 'new-long-password');
    expect(fetcher.mock.calls[2]?.[0]).toBe('/api/auth/reset');
    expect(JSON.parse(fetcher.mock.calls[2]?.[1].body)).toEqual({
      challengeId: 'recovery-id',
      code: '123456',
      password: 'new-long-password',
    });
    expect(recoveryChallenge.value).toBeNull();
    expect(localStorage.length).toBe(0);
  });
  it('preserves a challenge for a retry after a rejected code', async () => {
    fetcher.mockResolvedValueOnce(ok({ challengeId: 'recovery-id' })).mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({ message: 'Código inválido o vencido.' }),
    });
    await authService.requestRecovery('student@upc.edu.pe');
    await expect(authService.resetPassword('000000', 'new-long-password')).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(recoveryChallenge.value?.challengeId).toBe('recovery-id');
  });
  it('does not call reset without an active challenge', async () => {
    await expect(authService.resetPassword('123456', 'new-long-password')).rejects.toThrow(
      'expired',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects a malformed challenge instead of navigating to a fake success', async () => {
    fetcher.mockResolvedValueOnce(ok({}));
    await expect(
      authService.register({
        name: 'Student',
        email: 'student@upc.edu.pe',
        password: 'long-password',
      }),
    ).rejects.toThrow('Invalid challenge');
    expect(verificationChallenge.value).toBeNull();
  });
});

describe('verification and restoration', () => {
  it('resend replaces challenge and verification sends the new challengeId then clears memory', async () => {
    fetcher
      .mockResolvedValueOnce(ok({ challengeId: 'old' }))
      .mockResolvedValueOnce(ok({ challengeId: 'new' }))
      .mockResolvedValueOnce(ok({ message: 'Verified' }));
    await authService.register({
      name: 'Student',
      email: 'student@upc.edu.pe',
      password: 'long-password',
    });
    await authService.resendVerification('student@upc.edu.pe');
    expect(JSON.parse(fetcher.mock.calls[2]?.[1].body)).toEqual({
      email: 'student@upc.edu.pe',
      challengeId: 'old',
    });
    expect(verificationChallenge.value?.challengeId).toBe('new');
    await authService.verify('123456');
    expect(JSON.parse(fetcher.mock.calls[3]?.[1].body)).toEqual({
      challengeId: 'new',
      code: '123456',
    });
    expect(verificationChallenge.value).toBeNull();
  });
  it('restores an existing cookie session and shares concurrent requests', async () => {
    fetcher.mockResolvedValueOnce(
      ok({ id: 'restored', name: 'Student', email: 'student@upc.edu.pe' }),
    );
    await Promise.all([restoreSession(), restoreSession()]);
    expect(currentStudent.value?.id).toBe('restored');
    expect(fetcher.mock.calls.filter((call) => String(call[0]).endsWith('/auth/me'))).toHaveLength(
      1,
    );
  });
  it('clears session memory on an auth/me 401', async () => {
    verificationChallenge.value = {
      challengeId: 'old',
      email: 'student@upc.edu.pe',
      expiresAt: Date.now() + 1000,
    };
    fetcher.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Expired' }),
    });
    await expect(restoreSession()).rejects.toThrow('Expired');
    expect(currentStudent.value).toBeNull();
    expect(verificationChallenge.value).toBeNull();
  });
});
