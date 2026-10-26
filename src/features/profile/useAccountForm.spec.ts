import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAccountForm } from './useAccountForm';
import { authService, currentStudent } from '@/services/authService';
import { ApiError } from '@/services/apiClient';

const student = {
  id: 'owner',
  email: 'camila@upc.edu.pe',
  name: 'Camila Prueba',
  campus: 'Villa',
  career: 'Ingeniería',
  cycle: '6',
  language: 'es',
  payment_phone: null,
} as const;

beforeEach(() => {
  currentStudent.value = { ...student };
  vi.spyOn(authService, 'updateProfile').mockResolvedValue(undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  currentStudent.value = null;
});

describe('account form', () => {
  it('preserves unchanged legacy numbers while rejecting a newly changed invalid number', async () => {
    currentStudent.value = { ...student, payment_phone: '+51 987 654 321' };
    const form = useAccountForm();
    form.draft.cycle = '7';
    expect(await form.save()).toBe(true);
    form.draft.paymentPhone = '+51 123456';
    expect(await form.save()).toBe(false);
    expect(form.errors.value.paymentPhone).toBe('invalidPhone');
  });
  it('fills from the session and sends only the real profile contract', async () => {
    const form = useAccountForm();
    expect(form.draft).toMatchObject({
      name: 'Camila Prueba',
      campus: 'Villa',
      career: 'Ingeniería',
      cycle: '6',
      paymentPhone: '',
    });
    form.draft.name = '  Camila Ríos  ';
    form.draft.campus = '';
    form.draft.career = '  ';
    form.draft.paymentPhone = ' 987654321 ';
    expect(await form.save()).toBe(true);
    expect(authService.updateProfile).toHaveBeenCalledWith({
      name: 'Camila Ríos',
      campus: null,
      career: null,
      cycle: '6',
      language: 'es',
      paymentPhone: '987654321',
    });
    expect(form.saved.value).toBe(true);
  });

  it('reports field errors without calling the API', async () => {
    const form = useAccountForm();
    form.draft.name = '   ';
    form.draft.career = 'x'.repeat(81);
    form.draft.cycle = 'x'.repeat(21);
    form.draft.paymentPhone = '12ab';
    expect(await form.save()).toBe(false);
    expect(form.errors.value).toEqual({
      name: 'required',
      career: 'tooLong',
      cycle: 'tooLong',
      paymentPhone: 'invalidPhone',
    });
    expect(authService.updateProfile).not.toHaveBeenCalled();
  });

  it('keeps the account language and the draft when the server rejects the change', async () => {
    currentStudent.value = { ...student, language: 'en' };
    vi.mocked(authService.updateProfile).mockRejectedValueOnce(new ApiError('Server error', 500));
    const form = useAccountForm();
    form.draft.cycle = '7';
    expect(await form.save()).toBe(false);
    expect(authService.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'en', cycle: '7' }),
    );
    expect(form.failed.value).toBe(true);
    expect(form.saved.value).toBe(false);
    expect(form.draft.cycle).toBe('7');
  });
});
