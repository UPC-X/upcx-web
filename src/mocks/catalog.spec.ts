import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { currentStudent, verificationChallenge, recoveryChallenge } from '@/services/authService';
import { createMockCatalogSource } from './catalog';

beforeEach(() => {
  vi.stubEnv('DEV', true);
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe('isolated mock catalog source', () => {
  it('makes no HTTP calls, changes no authentication refs and stores no credentials', async () => {
    const previous = [currentStudent.value, verificationChallenge.value, recoveryChallenge.value];
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const source = createMockCatalogSource();
    await source.getListings('es_419');
    await source.setSaved('mock-book', true);
    expect(fetcher).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect([currentStudent.value, verificationChallenge.value, recoveryChallenge.value]).toEqual(
      previous,
    );
  });
  it('keeps favorites only in its own disposable instance and returns fresh data', async () => {
    const source = createMockCatalogSource();
    const first = await source.getListings('es_419');
    first[0]!.title = 'Changed';
    await source.setSaved('mock-book', true);
    const second = await source.getListings('en_US');
    expect(second[0]?.title).toBe('Scientific calculator');
    expect(second[1]?.saved).toBe(true);
    const fresh = await createMockCatalogSource().getListings('es_419');
    expect(fresh.every((item) => !item.saved)).toBe(true);
  });
  it('does not mutate a different item when toggling a favorite', async () => {
    const source = createMockCatalogSource();
    await source.setSaved('mock-book', true);
    await source.setSaved('mock-book', false);
    expect((await source.getListings('es_419')).every((item) => !item.saved)).toBe(true);
  });
  it('refuses reads and writes outside development', async () => {
    vi.stubEnv('DEV', false);
    const source = createMockCatalogSource();
    await expect(source.getListings('es_419')).rejects.toThrow('Development-only');
    await expect(source.setSaved('mock-book', true)).rejects.toThrow('Development-only');
  });
});
