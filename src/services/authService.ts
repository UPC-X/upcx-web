import { ref, shallowRef } from 'vue';
import type { Campus } from '@/features/catalog/types';
import { TERMS_VERSION } from '@/features/auth/terms';
import { ApiError, apiRequest, onTermsRequired } from '@/services/apiClient';

export interface Student {
  id: string;
  email: string;
  name: string;
  campus?: Campus | null;
  career?: string | null;
  cycle?: string | null;
  language?: 'es' | 'en';
  payment_phone?: string | null;
  terms_version?: string;
  terms_accepted?: boolean;
}
/** Editable fields of the signed-in student; the email is not editable. */
export interface ProfileInput {
  name: string;
  campus: Campus | null;
  career: string | null;
  cycle: string | null;
  language: 'es' | 'en';
  paymentPhone: string | null;
}
export interface AuthChallenge {
  challengeId: string;
  email: string;
  expiresAt: number;
  resendAvailableAt?: number;
}

// Only the language preference is persisted. Session cookies are owned by the API.
export const currentStudent = shallowRef<Student | null>(null);
export const verificationChallenge = shallowRef<AuthChallenge | null>(null);
export const recoveryChallenge = shallowRef<AuthChallenge | null>(null);
// Email of a failed sign-in, offered again if the account still needs verification.
export const pendingVerificationEmail = ref('');
// Whether the terms are on screen. Opens when a session starts without them, and again when the API asks for them.
export const termsPrompt = ref(false);
onTermsRequired(() => {
  if (!currentStudent.value) return;
  currentStudent.value = { ...currentStudent.value, terms_accepted: false };
  termsPrompt.value = true;
});

function post<T>(path: string, payload: object): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(payload) });
}

function challenge(result: { challengeId: string }, email: string): AuthChallenge {
  if (!result?.challengeId) throw new Error('Invalid challenge response');
  return {
    challengeId: result.challengeId,
    email,
    expiresAt: Date.now() + 10 * 60 * 1000,
    resendAvailableAt: Date.now() + 60_000,
  };
}

export const sessionLoading = ref(false);
let restoring: Promise<Student> | undefined;
let restoreController: AbortController | undefined;
const sessionClearHandlers = new Set<() => void>();
export function onSessionCleared(handler: () => void) {
  sessionClearHandlers.add(handler);
  return () => sessionClearHandlers.delete(handler);
}
export function clearSession() {
  restoreController?.abort();
  restoring = undefined;
  sessionLoading.value = false;
  currentStudent.value = null;
  verificationChallenge.value = null;
  pendingVerificationEmail.value = '';
  recoveryChallenge.value = null;
  termsPrompt.value = false;
  sessionClearHandlers.forEach((handler) => handler());
}
export async function restoreSession(background = false): Promise<Student> {
  if (currentStudent.value) return currentStudent.value;
  if (restoring) return restoring;
  sessionLoading.value = !background;
  const controller = new AbortController();
  restoreController = controller;
  let task!: Promise<Student>;
  task = apiRequest<Student>('/auth/me', { signal: controller.signal })
    .then((student) => {
      controller.signal.throwIfAborted();
      currentStudent.value = student;
      termsPrompt.value = student.terms_accepted === false;
      return student;
    })
    .catch((error) => {
      if (error instanceof ApiError && error.status === 401) clearSession();
      throw error;
    })
    .finally(() => {
      if (restoring === task) {
        sessionLoading.value = false;
        restoring = undefined;
        restoreController = undefined;
      }
    });
  restoring = task;
  return task;
}
export const authService = {
  async verify(code: string) {
    const active = verificationChallenge.value;
    if (!active) throw new ApiError('Verification challenge missing', 410);
    await post('/auth/verify', { challengeId: active.challengeId, code });
    verificationChallenge.value = null;
  },
  async resendVerification(email: string) {
    // Sending the sign-up challenge keeps the name and password typed at registration;
    // without it the API verifies the mailbox but drops them.
    const previous = verificationChallenge.value;
    verificationChallenge.value = challenge(
      await post<{ challengeId: string }>(
        '/auth/resend',
        previous?.email === email ? { email, challengeId: previous.challengeId } : { email },
      ),
      email,
    );
  },
  async logout() {
    await post('/auth/logout', {});
    clearSession();
  },
  async register(payload: {
    name: string;
    email: string;
    password: string;
    termsVersion?: string;
  }) {
    verificationChallenge.value = challenge(
      await post<{ challengeId: string }>('/auth/register', payload),
      payload.email,
    );
  },
  async login(payload: { email: string; password: string }) {
    const result = await post<{ student?: Student }>('/auth/login', payload);
    clearSession();
    if (result?.student) {
      currentStudent.value = result.student;
      termsPrompt.value = result.student.terms_accepted === false;
    } else await restoreSession();
  },
  async requestRecovery(email: string) {
    recoveryChallenge.value = challenge(
      await post<{ challengeId: string }>('/auth/forgot', { email }),
      email,
    );
  },
  async resetPassword(code: string, password: string) {
    const active = recoveryChallenge.value;
    if (!active || active.expiresAt <= Date.now())
      throw new ApiError('Recovery challenge expired', 410);
    await post('/auth/reset', { challengeId: active.challengeId, code, password });
    recoveryChallenge.value = null;
  },
  /** Saves the profile and keeps the session student in sync with the server response. */
  async updateProfile(input: ProfileInput) {
    currentStudent.value = await apiRequest<Student>('/me/profile', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },
  /** Records that the student accepted the version of the terms this build shows. */
  async acceptTerms() {
    await post('/me/terms', { version: TERMS_VERSION });
    if (currentStudent.value)
      currentStudent.value = { ...currentStudent.value, terms_accepted: true };
    termsPrompt.value = false;
  },
  /** Sends the code that confirms closing the account to the student's mailbox. */
  async requestDeletionCode() {
    const result = await post<{ challengeId: string }>('/me/deletion/code', {});
    if (!result?.challengeId) throw new Error('Invalid challenge response');
    return result.challengeId;
  },
  /** Closes the account for good. The API ends every session of the student. */
  async deleteAccount(challengeId: string, code: string) {
    await post('/me/deletion', { challengeId, code });
    clearSession();
  },
};
