import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installApiErrorMessages } from '@/i18n/apiErrorMessages';
import { ApiError } from '@/services/apiClient';
import { authService, currentStudent } from '@/services/authService';
import { useTermsAcceptance } from './useTermsAcceptance';
installApiErrorMessages();
const student = { id: 'student', name: 'Persona ficticia', email: 'persona@upc.edu.pe' };
beforeEach(() => {
  vi.restoreAllMocks();
  currentStudent.value = null;
});

describe('accepting the terms', () => {
  it('is pending only when the API says the student has not accepted them', () => {
    const { pending } = useTermsAcceptance();
    expect(pending.value).toBe(false);
    currentStudent.value = { ...student };
    expect(pending.value).toBe(false);
    currentStudent.value = { ...student, terms_accepted: true };
    expect(pending.value).toBe(false);
    currentStudent.value = { ...student, terms_accepted: false };
    expect(pending.value).toBe(true);
  });
  it('asks to reload when this build shows an outdated version', async () => {
    vi.spyOn(authService, 'acceptTerms').mockRejectedValue(
      new ApiError('Outdated', 409, 'terms.version_outdated'),
    );
    const state = useTermsAcceptance();
    expect(await state.accept()).toBe(false);
    expect(state.outdated.value).toBe(true);
    expect(state.error.value).toBe('api.terms.version_outdated');
    expect(state.busy.value).toBe(false);
  });
  it('lets the student try again after any other failure', async () => {
    vi.spyOn(authService, 'acceptTerms').mockRejectedValue(new TypeError('offline'));
    const state = useTermsAcceptance();
    await state.accept();
    expect(state.outdated.value).toBe(false);
    expect(state.error.value).toBe('termsGate.error');
  });
});
