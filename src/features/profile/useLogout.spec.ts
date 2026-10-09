import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLogout } from './useLogout';
import { authService } from '@/services/authService';
vi.mock('@/services/authService', () => ({ authService: { logout: vi.fn() } }));
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
});
afterEach(() => scope.stop());
describe('confirmed logout using the existing session service', () => {
  it('does not navigate or report success until logout succeeds, and blocks duplicates', async () => {
    let finish!: () => void;
    vi.mocked(authService.logout).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const navigate = vi.fn().mockResolvedValue(undefined);
    const state = scope.run(() => useLogout(navigate))!;
    const pending = state.logout();
    expect(state.busy.value).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(await state.logout()).toBe(false);
    expect(authService.logout).toHaveBeenCalledTimes(1);
    finish();
    expect(await pending).toBe(true);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(state.busy.value).toBe(false);
  });
  it('keeps the current view on failure and permits an explicit retry', async () => {
    vi.mocked(authService.logout)
      .mockRejectedValueOnce(new Error('Unavailable'))
      .mockResolvedValueOnce();
    const navigate = vi.fn().mockResolvedValue(undefined);
    const state = scope.run(() => useLogout(navigate))!;
    expect(await state.logout()).toBe(false);
    expect(state.error.value).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(await state.logout()).toBe(true);
    expect(state.error.value).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
  });
  it('does not navigate from an already disposed view', async () => {
    let finish!: () => void;
    vi.mocked(authService.logout).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const navigate = vi.fn().mockResolvedValue(undefined);
    const state = scope.run(() => useLogout(navigate))!;
    const pending = state.logout();
    scope.stop();
    finish();
    await pending;
    expect(navigate).not.toHaveBeenCalled();
  });
});
