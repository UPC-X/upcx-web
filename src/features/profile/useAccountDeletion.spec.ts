import { effectScope } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installApiErrorMessages } from '@/i18n/apiErrorMessages';
import { ApiError } from '@/services/apiClient';
import { useAccountDeletion } from './useAccountDeletion';

const mocks = vi.hoisted(() => ({ requestDeletionCode: vi.fn(), deleteAccount: vi.fn() }));
vi.mock('@/services/authService', () => ({ authService: mocks }));
installApiErrorMessages();
let scope: ReturnType<typeof effectScope>;
function start() {
  const onDeleted = vi.fn().mockResolvedValue(undefined);
  const state = scope.run(() => useAccountDeletion(onDeleted))!;
  state.start();
  return { state, onDeleted };
}
beforeEach(() => {
  scope = effectScope();
  mocks.requestDeletionCode.mockReset().mockResolvedValue('challenge');
  mocks.deleteAccount.mockReset().mockResolvedValue(undefined);
});
afterEach(() => scope.stop());

describe('closing the account', () => {
  it('asks for the code, then closes the account with it and moves on', async () => {
    const { state, onDeleted } = start();
    expect(state.open.value).toBe(true);
    await state.requestCode();
    expect(state.challengeId.value).toBe('challenge');
    state.code.value = ' 123456 ';
    expect(await state.confirm()).toBe(true);
    expect(mocks.deleteAccount).toHaveBeenCalledWith('challenge', '123456');
    expect(state.open.value).toBe(false);
    expect(onDeleted).toHaveBeenCalledOnce();
  });
  it('moves on even though ending the session removes the form', async () => {
    const { state, onDeleted } = start();
    await state.requestCode();
    state.code.value = '123456';
    mocks.deleteAccount.mockImplementation(async () => scope.stop());
    expect(await state.confirm()).toBe(true);
    expect(onDeleted).toHaveBeenCalledOnce();
  });
  it('points to the conversations while a deal is open, without asking for a code', async () => {
    mocks.requestDeletionCode.mockRejectedValue(new ApiError('Open', 409, 'account.open_deals'));
    const { state } = start();
    expect(await state.requestCode()).toBe(false);
    expect(state.error.value).toBe('api.account.open_deals');
    expect(state.openDeals.value).toBe(true);
    expect(state.challengeId.value).toBe('');
  });
  it('says when the mail quota ran out', async () => {
    mocks.requestDeletionCode.mockRejectedValue(new ApiError('Quota', 503, 'mail.daily_quota'));
    const { state } = start();
    await state.requestCode();
    expect(state.error.value).toBe('api.mail.daily_quota');
    expect(state.openDeals.value).toBe(false);
  });
  it('sends nothing until the code has six digits', async () => {
    const { state } = start();
    await state.requestCode();
    state.code.value = '12345';
    expect(await state.confirm()).toBe(false);
    expect(state.error.value).toBe('deletion.codeInvalid');
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
  });
  it('keeps the account and the screen after a rejected code', async () => {
    mocks.deleteAccount.mockRejectedValue(new ApiError('Wrong', 400, 'auth.code_invalid'));
    const { state, onDeleted } = start();
    await state.requestCode();
    state.code.value = '123456';
    expect(await state.confirm()).toBe(false);
    expect(state.error.value).toBe('api.auth.code_invalid');
    expect(state.open.value).toBe(true);
    expect(onDeleted).not.toHaveBeenCalled();
  });
  it('replaces the code when another one is requested', async () => {
    const { state } = start();
    await state.requestCode();
    state.code.value = '123456';
    mocks.requestDeletionCode.mockResolvedValue('second');
    await state.requestCode();
    expect(state.challengeId.value).toBe('second');
    expect(state.code.value).toBe('');
  });
  it('starts clean when the dialog opens again', async () => {
    const { state } = start();
    await state.requestCode();
    state.code.value = '123456';
    state.error.value = 'deletion.error';
    state.start();
    expect(state.challengeId.value).toBe('');
    expect(state.code.value).toBe('');
    expect(state.error.value).toBe('');
  });
});
