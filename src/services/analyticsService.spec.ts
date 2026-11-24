import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiRequest = vi.fn();
vi.mock('./apiClient', async (original) => ({
  ...(await original<typeof import('./apiClient')>()),
  apiRequest: (...args: unknown[]) => apiRequest(...args),
}));

const { currentStudent } = await import('./authService');
const { analyticsService, analyticsState, CONTACT_EXPERIMENT } = await import('./analyticsService');

const granted = {
  consent: true,
  version: '2026-11',
  current_version: '2026-11',
  experiments: { [CONTACT_EXPERIMENT]: 'B' },
};
const declined = {
  consent: false,
  version: '2026-11',
  current_version: '2026-11',
  experiments: {},
};
const sent = () => apiRequest.mock.calls.filter(([path]) => path === '/me/analytics/events');

beforeEach(async () => {
  apiRequest.mockReset();
  currentStudent.value = null;
  await Promise.resolve();
  currentStudent.value = {
    id: 'synthetic-student',
    name: 'Estudiante sintético',
    email: 'u000@upc.edu.pe',
  } as never;
  await Promise.resolve();
});

describe('product measurement', () => {
  it('measures nothing and shows the usual screen without consent', async () => {
    apiRequest.mockResolvedValueOnce(declined);
    await analyticsService.ensureLoaded();
    analyticsService.track('listing_saved', { visit: 'x' });
    analyticsService.exposed(CONTACT_EXPERIMENT);
    await analyticsService.flush();
    expect(analyticsService.variant(CONTACT_EXPERIMENT)).toBe('A');
    expect(sent()).toHaveLength(0);
  });

  it('uses the assigned condition, reports one exposure per session and sends a batch with stable ids', async () => {
    apiRequest.mockResolvedValueOnce(granted).mockResolvedValue({ accepted: 2 });
    await analyticsService.ensureLoaded();
    expect(analyticsService.variant(CONTACT_EXPERIMENT)).toBe('B');
    analyticsService.exposed(CONTACT_EXPERIMENT);
    analyticsService.exposed(CONTACT_EXPERIMENT);
    analyticsService.track('search_completed', { filters: 1, results: 3, has_query: false });
    await analyticsService.flush();
    const body = JSON.parse(sent()[0]![1].body);
    expect(body.events.map((e: { name: string }) => e.name)).toEqual([
      'experiment_exposed',
      'search_completed',
    ]);
    expect(body.events[0].properties).toEqual({ experiment: CONTACT_EXPERIMENT, variant: 'B' });
    expect(body.events[0].id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('keeps a failed batch for the next try and drops everything when the student leaves', async () => {
    apiRequest
      .mockResolvedValueOnce(granted)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ accepted: 1 });
    await analyticsService.ensureLoaded();
    analyticsService.track('listing_saved', { visit: 'v' });
    await analyticsService.flush();
    await analyticsService.flush();
    const [first, retry] = sent();
    expect(JSON.parse(retry![1].body).events[0].id).toBe(JSON.parse(first![1].body).events[0].id);

    apiRequest.mockResolvedValueOnce(declined);
    analyticsService.track('listing_saved', { visit: 'w' });
    await analyticsService.decide(false);
    expect(apiRequest).toHaveBeenLastCalledWith(
      '/me/analytics',
      expect.objectContaining({ method: 'PUT', body: '{"consent":false}' }),
    );
    expect(analyticsState.value?.consent).toBe(false);
    const before = sent().length;
    await analyticsService.flush();
    expect(sent()).toHaveLength(before);
  });
});
