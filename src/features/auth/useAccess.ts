import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ApiError } from '@/services/apiClient';
import { authService, pendingVerificationEmail, recoveryChallenge } from '@/services/authService';
import { TERMS_VERSION } from './terms';
import { institutionalEmailError, passwordError } from './validation';

export type AccessMode = 'register' | 'login' | 'forgot' | 'reset';
export type RecoveryState = 'form' | 'sent' | 'expired' | 'updated';
// A full mailbox quota is not a connection problem: the student must know when it is worth trying again.
const MAIL_NOTICES: Record<string, string> = {
  'mail.daily_quota': 'mailDailyQuota',
  'mail.monthly_quota': 'mailMonthlyQuota',
  'mail.unavailable': 'mailUnavailable',
  // Waiting a minute would not help with these two.
  'auth.code_daily_limit': 'codeDailyLimit',
  'auth.too_many_codes': 'tooManyCodes',
};

export function useAccess(mode: AccessMode) {
  const router = useRouter();
  const name = ref('');
  // Recovery also verifies a pending account, so it starts from the email that just failed.
  const email = ref(
    recoveryChallenge.value?.email ?? (mode === 'forgot' ? pendingVerificationEmail.value : ''),
  );
  const password = ref('');
  const confirmation = ref('');
  const code = ref('');
  const accepted = ref(false);
  const busy = ref(false);
  const errors = ref<Record<string, string>>({});
  const notice = ref('');
  const state = ref<RecoveryState>(
    mode === 'reset' &&
      (!recoveryChallenge.value || recoveryChallenge.value.expiresAt <= Date.now())
      ? 'expired'
      : 'form',
  );
  let disposed = false;
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;
  onBeforeUnmount(() => {
    disposed = true;
    clearTimeout(expiryTimer);
    password.value = '';
    confirmation.value = '';
    code.value = '';
  });

  function scheduleExpiry() {
    clearTimeout(expiryTimer);
    const active = recoveryChallenge.value;
    if (mode === 'reset' && active) {
      expiryTimer = setTimeout(expireRecovery, Math.max(0, active.expiresAt - Date.now()));
    }
  }
  scheduleExpiry();

  const title = computed(() => {
    if (state.value !== 'form') return 'auth.' + state.value + 'Title';
    return 'auth.' + mode + 'Title';
  });
  const eyebrow = computed(
    () => 'auth.' + (mode === 'register' ? 'join' : mode === 'login' ? 'welcome' : 'account'),
  );
  const action = computed(() =>
    mode === 'register' && errors.value.email ? 'auth.correctRegister' : 'auth.' + mode + 'Action',
  );

  function clearError(field: string) {
    delete errors.value[field];
    notice.value = '';
  }

  function expireRecovery() {
    state.value = 'expired';
    recoveryChallenge.value = null;
    password.value = '';
    confirmation.value = '';
    code.value = '';
    clearTimeout(expiryTimer);
  }

  async function focusError() {
    await nextTick();
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  async function submit() {
    if (busy.value) return;
    const next: Record<string, string> = {};
    if (mode !== 'reset') {
      const error = institutionalEmailError(email.value);
      if (error) next.email = error;
    }
    if (mode === 'register') {
      if (!name.value.trim()) next.name = 'auth.errors.nameRequired';
      if (!accepted.value) next.accepted = 'auth.errors.termsRequired';
    }
    if (mode !== 'forgot') {
      const error = passwordError(password.value, mode !== 'login');
      if (error) next.password = error;
    }
    if (mode === 'reset') {
      if (!/^[0-9]{6}$/.test(code.value)) next.code = 'auth.errors.codeInvalid';
      if (!confirmation.value || password.value !== confirmation.value)
        next.confirmation = 'auth.errors.mismatch';
      if (!recoveryChallenge.value || recoveryChallenge.value.expiresAt <= Date.now()) {
        expireRecovery();
        return;
      }
    }
    errors.value = next;
    notice.value = '';
    if (Object.keys(next).length) {
      await focusError();
      return;
    }

    busy.value = true;
    try {
      const normalized = email.value.trim().toLowerCase();
      if (mode === 'register') {
        await authService.register({
          name: name.value.trim(),
          email: normalized,
          password: password.value,
          termsVersion: TERMS_VERSION,
        });
        if (!disposed) await router.push({ name: 'verification-pending' });
      } else if (mode === 'login') {
        await authService.login({ email: normalized, password: password.value });
        if (!disposed) await router.push({ name: 'catalog' });
      } else if (mode === 'forgot') {
        await authService.requestRecovery(normalized);
        if (!disposed) {
          email.value = normalized;
          state.value = 'sent';
        }
      } else {
        await authService.resetPassword(code.value, password.value);
        if (!disposed) {
          state.value = 'updated';
          clearTimeout(expiryTimer);
        }
      }
      password.value = '';
      confirmation.value = '';
      code.value = '';
    } catch (error) {
      if (disposed) return;
      const status = error instanceof ApiError ? error.status : 0;
      const mailNotice = error instanceof ApiError ? MAIL_NOTICES[error.code ?? ''] : undefined;
      if (mailNotice) notice.value = mailNotice;
      else if (status === 429) notice.value = 'rateLimit';
      else if (status === 0 || status >= 500) notice.value = 'network';
      else if (mode === 'login' && status === 401) {
        notice.value = 'credentials';
        errors.value.password = 'auth.errors.credentials';
        pendingVerificationEmail.value = email.value.trim().toLowerCase();
      } else if (mode === 'register' && status === 409) {
        notice.value = 'registered';
        pendingVerificationEmail.value = email.value.trim().toLowerCase();
      } else if (
        mode === 'reset' &&
        (status === 410 ||
          (error instanceof ApiError && error.message.includes('Solicita uno nuevo')))
      )
        expireRecovery();
      else if (mode === 'reset' && status === 400) errors.value.code = 'auth.errors.codeRejected';
      else if (mode === 'forgot' && status === 404) {
        notice.value = 'inactive';
        errors.value.email = 'auth.errors.inactive';
      } else notice.value = 'requestFailed';
      await focusError();
    } finally {
      if (!disposed) busy.value = false;
    }
  }

  return {
    name,
    email,
    password,
    confirmation,
    code,
    accepted,
    busy,
    errors,
    notice,
    state,
    title,
    eyebrow,
    action,
    clearError,
    submit,
  };
}
