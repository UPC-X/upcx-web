import { describe, expect, it, vi } from 'vitest';
import { validateTicket } from './useSupportTicket';
import { supportService } from '@/services/supportService';
import { onUnauthorized, resetRuntimeConfigForTests } from '@/services/apiClient';

describe('support ticket validation', () => {
  it('requires both fields and keeps the API length limits', () => {
    expect(validateTicket('  ', 'hola').errors.subject).toBe('support.errors.required');
    expect(validateTicket('a'.repeat(101), 'hola').errors.subject).toBe(
      'support.errors.ticketSubjectLength',
    );
    expect(validateTicket('Asunto', '').errors.body).toBe('support.errors.required');
    expect(validateTicket('  Asunto  ', '  Consulta  ')).toEqual({
      errors: {},
      subject: 'Asunto',
      body: 'Consulta',
    });
  });
});

describe('support service', () => {
  it('posts the trimmed ticket', async () => {
    resetRuntimeConfigForTests();
    const fetcher = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ apiBase: '' }),
    });
    fetcher.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'ticket-1', subject: 'Asunto', status: 'open' }),
    });
    vi.stubGlobal('fetch', fetcher);
    onUnauthorized(() => {});
    await expect(supportService.create('Asunto', 'Consulta')).resolves.toMatchObject({
      id: 'ticket-1',
      status: 'open',
    });
    vi.unstubAllGlobals();
    resetRuntimeConfigForTests();
  });
});
