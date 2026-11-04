import { createApp, h, type App } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/apiClient';
import { pendingVerificationEmail, recoveryChallenge } from '@/services/authService';
import { TERMS_VERSION } from './terms';
import { useAccess, type AccessMode } from './useAccess';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  register: vi.fn(),
  login: vi.fn(),
  requestRecovery: vi.fn(),
  resetPassword: vi.fn(),
}));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/services/authService', async (original) => ({
  ...(await original<typeof import('@/services/authService')>()),
  authService: mocks,
}));

let app: App | undefined;
let host: HTMLElement;
function mount(mode: AccessMode) {
  let access!: ReturnType<typeof useAccess>;
  host = document.createElement('div');
  document.body.append(host);
  app = createApp({
    setup() {
      access = useAccess(mode);
      return () => h('div');
    },
  });
  app.mount(host);
  return access;
}
beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset().mockResolvedValue(undefined));
  recoveryChallenge.value = null;
});
afterEach(() => {
  app?.unmount();
  host?.remove();
  vi.useRealTimers();
});

describe('W-01 access state machine', () => {
  it('validates registration before any request', async () => {
    const access = mount('register');
    await access.submit();
    expect(access.errors.value).toEqual({
      email: 'auth.errors.emailRequired',
      name: 'auth.errors.nameRequired',
      accepted: 'auth.errors.termsRequired',
      password: 'auth.errors.passwordRequired',
    });
    expect(mocks.register).not.toHaveBeenCalled();
  });
  it('normalizes the email and name, clears secrets and only navigates to minimal W-02', async () => {
    const access = mount('register');
    access.email.value = ' Student@UPC.EDU.PE ';
    access.name.value = ' Student ';
    access.password.value = 'valid-password';
    access.accepted.value = true;
    await access.submit();
    expect(mocks.register).toHaveBeenCalledWith({
      name: 'Student',
      email: 'student@upc.edu.pe',
      password: 'valid-password',
      termsVersion: TERMS_VERSION,
    });
    expect(mocks.push).toHaveBeenCalledWith({ name: 'verification-pending' });
    expect(access.password.value).toBe('');
  });
  it('prevents duplicate submission while busy', async () => {
    let resolve!: () => void;
    mocks.login.mockImplementation(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    const access = mount('login');
    access.email.value = 'student@upc.edu.pe';
    access.password.value = 'password';
    const first = access.submit();
    await access.submit();
    expect(mocks.login).toHaveBeenCalledTimes(1);
    expect(access.busy.value).toBe(true);
    resolve();
    await first;
    expect(mocks.push).toHaveBeenCalledWith({ name: 'catalog' });
    expect(access.notice.value).toBe('');
    expect(access.password.value).toBe('');
    expect(mocks.push).toHaveBeenCalledTimes(1);
  });
  it.each([
    [401, 'credentials'],
    [429, 'rateLimit'],
    [503, 'network'],
    [400, 'requestFailed'],
  ] as const)('handles login status %s', async (status, notice) => {
    mocks.login.mockRejectedValue(new ApiError('internal-message', status));
    const access = mount('login');
    access.email.value = 'student@upc.edu.pe';
    access.password.value = 'password';
    await access.submit();
    expect(access.notice.value).toBe(notice);
    expect(access.busy.value).toBe(false);
    access.clearError('password');
    expect(access.notice.value).toBe('');
  });
  it('starts recovery from the email that failed, since recovery also verifies it', () => {
    pendingVerificationEmail.value = 'student@upc.edu.pe';
    expect(mount('forgot').email.value).toBe('student@upc.edu.pe');
    app?.unmount();
    host.remove();
    expect(mount('login').email.value).toBe('');
  });
  it('keeps the email of a failed sign-in to offer recovery', async () => {
    pendingVerificationEmail.value = '';
    mocks.login.mockRejectedValue(new ApiError('Credenciales', 401));
    const access = mount('login');
    access.email.value = ' Student@UPC.edu.pe ';
    access.password.value = 'password';
    await access.submit();
    expect(access.notice.value).toBe('credentials');
    expect(pendingVerificationEmail.value).toBe('student@upc.edu.pe');
    expect(mocks.push).not.toHaveBeenCalled();
  });
  it.each([
    ['mail.daily_quota', 'mailDailyQuota'],
    ['mail.monthly_quota', 'mailMonthlyQuota'],
    ['mail.unavailable', 'mailUnavailable'],
  ])('tells %s apart from a connection problem', async (code, notice) => {
    mocks.requestRecovery.mockRejectedValue(new ApiError('Mail', 503, code));
    const access = mount('forgot');
    access.email.value = 'student@upc.edu.pe';
    await access.submit();
    expect(access.notice.value).toBe(notice);
    expect(access.state.value).toBe('form');
  });
  it.each([
    ['auth.code_daily_limit', 'codeDailyLimit'],
    ['auth.too_many_codes', 'tooManyCodes'],
  ])('does not ask to wait a minute for %s', async (code, notice) => {
    mocks.requestRecovery.mockRejectedValue(new ApiError('Limit', 429, code));
    const access = mount('forgot');
    access.email.value = 'student@upc.edu.pe';
    await access.submit();
    expect(access.notice.value).toBe(notice);
    expect(access.state.value).toBe('form');
  });
  it('asks to wait a minute for any other limit', async () => {
    mocks.requestRecovery.mockRejectedValue(new ApiError('Wait', 429, 'auth.code_wait'));
    const access = mount('forgot');
    access.email.value = 'student@upc.edu.pe';
    await access.submit();
    expect(access.notice.value).toBe('rateLimit');
  });
  it('does not turn a failed registration into success', async () => {
    mocks.register.mockRejectedValue(new ApiError('Existing', 409));
    const access = mount('register');
    access.name.value = 'Student';
    access.email.value = 'student@upc.edu.pe';
    access.password.value = 'valid-password';
    access.accepted.value = true;
    await access.submit();
    expect(access.notice.value).toBe('registered');
    expect(mocks.push).not.toHaveBeenCalled();
    expect(pendingVerificationEmail.value).toBe('student@upc.edu.pe');
  });
  it('shows sent without claiming the account exists', async () => {
    const access = mount('forgot');
    access.email.value = 'student@upc.edu.pe';
    await access.submit();
    expect(access.state.value).toBe('sent');
  });
  it('treats a direct reset visit without a challenge as expired', async () => {
    const access = mount('reset');
    await access.submit();
    expect(access.state.value).toBe('expired');
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });
  it('validates code and matching passwords before reset', async () => {
    recoveryChallenge.value = {
      challengeId: 'id',
      email: 'student@upc.edu.pe',
      expiresAt: Date.now() + 600_000,
    };
    const access = mount('reset');
    access.password.value = 'valid-password';
    access.confirmation.value = 'different-password';
    access.code.value = 'abc';
    await access.submit();
    expect(access.errors.value).toEqual({
      code: 'auth.errors.codeInvalid',
      confirmation: 'auth.errors.mismatch',
    });
    expect(mocks.resetPassword).not.toHaveBeenCalled();
    access.code.value = '123456';
    access.confirmation.value = 'valid-password';
    await access.submit();
    expect(access.state.value).toBe('updated');
    expect(access.password.value).toBe('');
    expect(access.code.value).toBe('');
  });
  it('expires after ten minutes and clears password/code fields', async () => {
    vi.useFakeTimers();
    recoveryChallenge.value = {
      challengeId: 'id',
      email: 'student@upc.edu.pe',
      expiresAt: Date.now() + 600_000,
    };
    const access = mount('reset');
    access.password.value = 'valid-password';
    access.code.value = '123456';
    await vi.advanceTimersByTimeAsync(600_001);
    expect(access.state.value).toBe('expired');
    expect(access.password.value).toBe('');
    expect(access.code.value).toBe('');
  });
  it('obeys server expiry and can retry a wrong code', async () => {
    recoveryChallenge.value = {
      challengeId: 'id',
      email: 'student@upc.edu.pe',
      expiresAt: Date.now() + 600_000,
    };
    const access = mount('reset');
    access.password.value = access.confirmation.value = 'valid-password';
    access.code.value = '123456';
    mocks.resetPassword
      .mockRejectedValueOnce(new ApiError('Código inválido o vencido.', 400))
      .mockRejectedValueOnce(new ApiError('Código inválido o vencido. Solicita uno nuevo.', 400));
    await access.submit();
    expect(access.errors.value.code).toBe('auth.errors.codeRejected');
    expect(access.state.value).toBe('form');
    await access.submit();
    expect(access.state.value).toBe('expired');
  });
  it('does not navigate after a response to an already-unmounted form', async () => {
    let resolve!: () => void;
    mocks.register.mockImplementation(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    const access = mount('register');
    access.name.value = 'Student';
    access.email.value = 'student@upc.edu.pe';
    access.password.value = 'valid-password';
    access.accepted.value = true;
    const pending = access.submit();
    app?.unmount();
    app = undefined;
    resolve();
    await pending;
    expect(mocks.push).not.toHaveBeenCalled();
    expect(access.password.value).toBe('');
  });
});
