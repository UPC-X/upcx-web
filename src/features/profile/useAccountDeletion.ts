import { onScopeDispose, ref } from 'vue';
import { apiErrorKey } from '@/i18n/apiErrorMessages';
import { ApiError } from '@/services/apiClient';
import { authService } from '@/services/authService';

const CODE = /^[0-9]{6}$/;
/** Closing the account takes a code from the mailbox, so a session left open cannot do it alone. */
export function useAccountDeletion(onDeleted: () => Promise<unknown>) {
  const open = ref(false),
    challengeId = ref(''),
    code = ref(''),
    busy = ref(false),
    error = ref(''),
    openDeals = ref(false);
  let disposed = false;
  function fail(cause: unknown) {
    const apiCode = cause instanceof ApiError ? cause.code : null;
    error.value = apiErrorKey(apiCode, 'deletion.error');
    openDeals.value = apiCode === 'account.open_deals';
  }
  function start() {
    challengeId.value = '';
    code.value = '';
    error.value = '';
    openDeals.value = false;
    open.value = true;
  }
  async function requestCode() {
    if (busy.value) return false;
    busy.value = true;
    error.value = '';
    openDeals.value = false;
    try {
      const id = await authService.requestDeletionCode();
      if (disposed) return false;
      challengeId.value = id;
      code.value = '';
      return true;
    } catch (cause) {
      if (!disposed) fail(cause);
      return false;
    } finally {
      if (!disposed) busy.value = false;
    }
  }
  async function confirm() {
    if (busy.value || !challengeId.value) return false;
    if (!CODE.test(code.value.trim())) {
      error.value = 'deletion.codeInvalid';
      return false;
    }
    busy.value = true;
    error.value = '';
    openDeals.value = false;
    try {
      await authService.deleteAccount(challengeId.value, code.value.trim());
      // Ending the session removes the profile and this form, so moving on cannot depend on them.
      open.value = false;
      await onDeleted();
      return true;
    } catch (cause) {
      if (!disposed) fail(cause);
      return false;
    } finally {
      if (!disposed) busy.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    code.value = '';
  });
  return { open, challengeId, code, busy, error, openDeals, start, requestCode, confirm };
}
