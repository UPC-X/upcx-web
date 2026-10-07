import { shallowRef } from 'vue';
import { ApiError, apiRequest } from '@/services/apiClient';

export interface Student {
  id: string;
  email: string;
  name: string;
}
export interface AuthChallenge {
  challengeId: string;
  email: string;
  expiresAt: number;
}

// Only the language preference is persisted. Session cookies are owned by the API.
export const currentStudent = shallowRef<Student | null>(null);
export const verificationChallenge = shallowRef<AuthChallenge | null>(null);
export const recoveryChallenge = shallowRef<AuthChallenge | null>(null);

function post<T>(path: string, payload: object): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body: JSON.stringify(payload) });
}

function challenge(result: { challengeId: string }, email: string): AuthChallenge {
  if (!result?.challengeId) throw new Error('Invalid challenge response');
  return { challengeId: result.challengeId, email, expiresAt: Date.now() + 10 * 60 * 1000 };
}

export const authService = {
  async register(payload: { name: string; email: string; password: string }) {
    verificationChallenge.value = challenge(
      await post<{ challengeId: string }>('/auth/register', payload),
      payload.email,
    );
  },
  async login(payload: { email: string; password: string }) {
    await post('/auth/login', payload);
    currentStudent.value = await apiRequest<Student>('/auth/me');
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
};
