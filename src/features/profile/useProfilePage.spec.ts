import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useProfilePage, PROFILE_PAGE_SIZE } from './useProfilePage';
import { ApiError } from '@/services/apiClient';
let scope: ReturnType<typeof effectScope>;
const page = Array.from({ length: PROFILE_PAGE_SIZE }, (_, i) => ({ id: String(i) }));
beforeEach(() => {
  scope = effectScope();
});
afterEach(() => scope.stop());
describe('profile paginated collections', () => {
  it('uses the exact total to hide more after a full final page', async () => {
    const fetch = vi.fn().mockResolvedValue({ items: page, total: PROFILE_PAGE_SIZE });
    const state = scope.run(() => useProfilePage(fetch))!;
    await state.load();
    expect(state.total.value).toBe(PROFILE_PAGE_SIZE);
    expect(state.more.value).toBe(false);
    expect(state.rows.value).toHaveLength(PROFILE_PAGE_SIZE);
  });
  it('uses the raw page cursor despite duplicates and never invents a total', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce([{ id: '19' }, { id: '20' }]);
    const state = scope.run(() => useProfilePage(fetch))!;
    await state.load();
    await state.load(true);
    expect(fetch.mock.calls[1]!.slice(0, 2)).toEqual([20, 20]);
    expect(state.rows.value).toHaveLength(21);
    expect(state.more.value).toBe(false);
  });
  it('handles a final empty page after an exact page-size result', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(page).mockResolvedValueOnce([]);
    const state = scope.run(() => useProfilePage(fetch))!;
    await state.load();
    expect(state.more.value).toBe(true);
    await state.load(true);
    expect(state.more.value).toBe(false);
    expect(state.rows.value).toEqual(page);
  });
  it('preserves rows after a failed next page and retries that same cursor', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page)
      .mockRejectedValueOnce(new ApiError('Offline', 503))
      .mockResolvedValueOnce([{ id: '20' }]);
    const state = scope.run(() => useProfilePage(fetch))!;
    await state.load();
    await state.load(true);
    expect(state.error.value).toBe(503);
    expect(state.rows.value).toEqual(page);
    await state.retry();
    expect(fetch.mock.calls[2]!.slice(0, 2)).toEqual([20, 20]);
    expect(state.rows.value).toHaveLength(21);
    expect(state.error.value).toBeNull();
  });
  it.each([401, 403, 404])('removes private rows after terminal %s', async (status) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page)
      .mockRejectedValueOnce(new ApiError('Rejected', status));
    const state = scope.run(() => useProfilePage(fetch))!;
    await state.load();
    await state.load(true);
    expect(state.rows.value).toEqual([]);
    expect(state.more.value).toBe(false);
    expect(state.error.value).toBe(status);
  });
  it('aborts a superseded request and ignores its later response', async () => {
    let resolve!: (rows: { id: string }[]) => void;
    const fetch = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      )
      .mockResolvedValueOnce([{ id: 'new' }]);
    const state = scope.run(() => useProfilePage(fetch))!;
    const first = state.load();
    const signal = fetch.mock.calls[0]![2] as AbortSignal;
    await state.load();
    expect(signal.aborted).toBe(true);
    resolve([{ id: 'old' }]);
    await first;
    expect(state.rows.value).toEqual([{ id: 'new' }]);
  });
  it('blocks duplicate next-page requests and cleans up when leaving', async () => {
    let resolve!: (rows: { id: string }[]) => void;
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(page)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      );
    const state = scope.run(() => useProfilePage(fetch))!;
    await state.load();
    const request = state.load(true);
    await state.load(true);
    expect(fetch).toHaveBeenCalledTimes(2);
    scope.stop();
    expect((fetch.mock.calls[1]![2] as AbortSignal).aborted).toBe(true);
    resolve([{ id: 'late' }]);
    await request;
    expect(state.rows.value).toEqual([]);
  });
});
