import { effectScope, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useConversation, CHAT_POLL_MS } from '@/features/chats/useConversation';
import { chatService } from '@/services/chatService';
import { paymentEvidenceService as service } from '@/services/paymentEvidenceService';
import { usePaymentEvidences } from './usePaymentEvidences';
import { usePrivateEvidenceImage } from './usePrivateEvidenceImage';
import { decodeEvidence, validateEvidence } from './validation';
import { ApiError } from '@/services/apiClient';
import type { Conversation } from '@/types/chat';
import type { Deal } from '@/types/deal';
import type { PaymentEvidence } from '@/types/paymentEvidence';
vi.mock('@/services/chatService', () => ({
  chatService: {
    forgetValidator: vi.fn(),
    conversation: vi.fn(),
    messages: vi.fn(),
    send: vi.fn(),
    markRead: vi.fn(),
  },
}));
vi.mock('@/features/chats/unreadStore', () => ({
  refreshUnread: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/services/paymentEvidenceService', () => ({
  paymentEvidenceService: {
    list: vi.fn(),
    upload: vi.fn(),
    received: vi.fn(),
    disputed: vi.fn(),
    image: vi.fn(),
  },
}));
vi.mock('./validation', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  validateEvidence: vi.fn(),
  decodeEvidence: vi.fn(),
}));
const receipt: PaymentEvidence = {
  id: 'receipt',
  conversationId: 'chat',
  dealId: 'deal',
  authorId: 'buyer',
  createdAt: '2026-10-08T12:00:00Z',
  method: null,
  amount: null,
  reference: null,
  status: 'sent',
  reviewedBy: null,
  reviewedAt: null,
  note: null,
  replacesId: null,
  replacedBy: null,
};
const theirs: PaymentEvidence = { ...receipt, id: 'theirs', authorId: 'seller' };
const deal: Deal = {
  id: 'deal',
  conversationId: 'chat',
  price: 18,
  campus: 'Villa',
  meetingPoint: 'Biblioteca',
  meetingAt: '2099-01-01T10:00:00Z',
  buyerConfirmed: false,
  sellerConfirmed: false,
  buyerAccepted: true,
  sellerAccepted: true,
  status: 'agreed',
  revision: 1,
  createdAt: receipt.createdAt,
  updatedAt: receipt.createdAt,
  holdsReservation: true,
  events: [],
  reviews: [],
};
const row: Conversation = {
  id: 'chat',
  listingId: 'listing',
  buyerId: 'buyer',
  sellerId: 'seller',
  buyerName: 'Bruno',
  sellerName: 'Ana',
  title: 'Libro',
  campus: 'Villa',
  price: 20,
  listingStatus: 'reserved',
  continuous: false,
  createdAt: receipt.createdAt,
  lastActivityAt: receipt.createdAt,
  unreadCount: 0,
  contactClosed: false,
  blockedByMe: false,
  reviews: [],
  messages: [],
  deal,
  dealHistory: [deal],
};
const withDeal = (next: Deal, extra: Partial<Conversation> = {}): Conversation => ({
  ...row,
  deal: next,
  dealHistory: [next],
  ...extra,
});
const flush = async () => {
  for (let i = 0; i < 8; i++) await nextTick();
};
let scope: ReturnType<typeof effectScope>;
const create = vi.fn(),
  revoke = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(chatService.markRead).mockResolvedValue(undefined);
  vi.mocked(chatService.messages).mockResolvedValue([]);
  vi.useFakeTimers();
  scope = effectScope();
  create.mockReturnValue('blob:temporary');
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = create;
      static revokeObjectURL = revoke;
    },
  );
  vi.mocked(chatService.conversation).mockResolvedValue(row);
  vi.mocked(service.list).mockResolvedValue([receipt]);
  vi.mocked(validateEvidence).mockResolvedValue({ width: 10, height: 10 });
  vi.mocked(decodeEvidence).mockResolvedValue();
  vi.mocked(service.upload).mockResolvedValue({ ...receipt, id: 'new' });
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function start(student = 'buyer', selected = '') {
  const chat = scope.run(() => useConversation('chat', student))!;
  const shown = ref(selected);
  const state = scope.run(() => usePaymentEvidences(chat, student, ref(true), shown))!;
  await chat.load();
  await flush();
  return { chat, state, shown };
}
describe('evidence lifecycle on the existing conversation', () => {
  it('retains a selected image across successful conversation polling and revokes it on leaving', async () => {
    const { state } = await start();
    await state.select(new File(['x'], 'x.png'));
    expect(state.file.value).not.toBeNull();
    vi.mocked(chatService.conversation).mockResolvedValue({ ...row });
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    await flush();
    expect(state.preview.value).toBe('blob:temporary');
    expect(revoke).not.toHaveBeenCalled();
    scope.stop();
    expect(revoke).toHaveBeenCalledWith('blob:temporary');
    expect(state.evidences.value).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('takes an image picked while a poll reads the list again', async () => {
    const { state } = await start();
    vi.mocked(chatService.conversation).mockResolvedValue({ ...row });
    vi.mocked(service.list).mockReturnValue(new Promise(() => undefined));
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    await flush();
    expect(state.loading.value).toBe(true);
    expect(state.canUpload.value).toBe(true);
    await state.select(new File(['x'], 'x.png'));
    expect(state.preview.value).toBe('blob:temporary');
    expect(state.file.value).not.toBeNull();
  });
  it.each(['proposed', 'cancelled', 'completed', 'no_show'] as const)(
    'allows reads, blocks uploads in %s state',
    async (status) => {
      vi.mocked(chatService.conversation).mockResolvedValue(withDeal({ ...deal, status }));
      const { state } = await start();
      expect(state.shown.value).toEqual([receipt]);
      expect(state.canUpload.value).toBe(false);
      await state.select(new File(['x'], 'x.png'));
      await state.upload();
      expect(service.upload).not.toHaveBeenCalled();
    },
  );
  it('uploads to a single item only from the deal holding its reservation, and to any agreed deal of a continuous offer', async () => {
    const unreserved = { ...deal, holdsReservation: false };
    vi.mocked(chatService.conversation).mockResolvedValue(
      withDeal(unreserved, { listingStatus: 'available' }),
    );
    expect((await start()).state.canUpload.value).toBe(false);
    vi.mocked(chatService.conversation).mockResolvedValue(
      withDeal(unreserved, { listingStatus: 'available', continuous: true }),
    );
    expect((await start()).state.canUpload.value).toBe(true);
  });
  it('sends the deal and the declared details once, and serializes with chat mutations', async () => {
    const { state, chat } = await start();
    await state.select(new File(['x'], 'x.png'));
    Object.assign(state.details, { method: 'yape', amount: ' 40,5 ', reference: ' A1 ' });
    let done!: (value: PaymentEvidence) => void;
    vi.mocked(service.upload).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    const pending = state.upload();
    await flush();
    await state.upload();
    chat.draft.value = 'hello';
    await chat.send();
    expect(service.upload).toHaveBeenCalledTimes(1);
    expect(service.upload).toHaveBeenCalledWith(
      'chat',
      expect.any(File),
      { dealId: 'deal', method: 'yape', amount: '40.5', reference: 'A1' },
      expect.any(AbortSignal),
    );
    expect(chatService.send).not.toHaveBeenCalled();
    done({ ...receipt, id: 'new' });
    expect(await pending).toBe(true);
    expect(state.success.value).toBe(true);
    expect(state.file.value).toBeNull();
    expect(state.details).toEqual({ method: '', amount: '', reference: '' });
    expect(revoke).toHaveBeenCalled();
  });
  it('does not POST declared details the API would reject', async () => {
    const { state } = await start();
    await state.select(new File(['x'], 'x.png'));
    for (const [amount, reference] of [
      ['0', ''],
      ['1e2', ''],
      ['1.234', ''],
      ['100000000', ''],
      ['', '12345'],
      ['', 'A-1'],
    ]) {
      Object.assign(state.details, { amount, reference });
      expect(await state.upload()).toBe(false);
    }
    expect(state.detailErrors.value).toEqual({ reference: 'referenceError' });
    expect(service.upload).not.toHaveBeenCalled();
  });
  it('keeps the API error code when the deal changed before the upload arrived', async () => {
    const { state } = await start();
    await state.select(new File(['x'], 'x.png'));
    vi.mocked(service.upload).mockRejectedValueOnce(
      new ApiError('Lost', 409, 'evidence.reservation_lost'),
    );
    expect(await state.upload()).toBe(false);
    expect(state.actionError.value).toBe(409);
    expect(state.actionCode.value).toBe('evidence.reservation_lost');
  });
  it('corrects an own receipt with a new one that names it, until it is declared received', async () => {
    const own: PaymentEvidence = { ...receipt, method: 'plin', amount: 40 };
    vi.mocked(service.list).mockResolvedValue([own, theirs]);
    const { state } = await start();
    const [mine, other] = state.shown.value;
    expect(state.canCorrect(mine!)).toBe(true);
    expect(state.canCorrect(other!)).toBe(false);
    expect(state.canCorrect({ ...mine!, status: 'received' })).toBe(false);
    state.startCorrection(mine!);
    expect(state.replacing.value).toBe('receipt');
    expect(state.details).toEqual({ method: 'plin', amount: '40', reference: '' });
    await state.select(new File(['x'], 'x.png'));
    const fix = { ...receipt, id: 'fix', replacesId: 'receipt' };
    vi.mocked(service.upload).mockResolvedValueOnce(fix);
    vi.mocked(service.list).mockResolvedValue([{ ...own, replacedBy: 'fix' }, theirs, fix]);
    expect(await state.upload()).toBe(true);
    expect(vi.mocked(service.upload).mock.calls[0]![2]).toEqual({
      dealId: 'deal',
      replacesId: 'receipt',
      method: 'plin',
      amount: '40',
    });
    expect(state.replacing.value).toBeNull();
    const corrected = state.shown.value.find((item) => item.id === 'receipt')!;
    expect(corrected.replacedBy).toBe('fix');
    expect(state.canCorrect(corrected)).toBe(false);
  });
  it('lets only the other participant answer a sent receipt, once, with an optional note', async () => {
    const old = { ...theirs, id: 'old', replacedBy: 'theirs' };
    vi.mocked(service.list).mockResolvedValue([receipt, theirs, old]);
    const { state } = await start();
    const [own, other, replaced] = state.shown.value;
    expect(state.canAnswer(own!)).toBe(false);
    expect(state.canAnswer(replaced!)).toBe(false);
    expect(state.canAnswer(other!)).toBe(true);
    expect(await state.answer(other!, false, 'x'.repeat(301))).toBe(false);
    expect(state.detailErrors.value).toEqual({ note: 'noteError' });
    expect(service.disputed).not.toHaveBeenCalled();
    const disputed: PaymentEvidence = { ...theirs, status: 'disputed', note: 'No llegó' };
    vi.mocked(service.disputed).mockResolvedValue(disputed);
    vi.mocked(service.list).mockResolvedValue([receipt, disputed, old]);
    expect(await state.answer(other!, false, ' No llegó ')).toBe(true);
    expect(service.disputed).toHaveBeenCalledWith('theirs', 'No llegó', expect.any(AbortSignal));
    const answered = state.shown.value.find((item) => item.id === 'theirs')!;
    expect(answered.status).toBe('disputed');
    expect(state.canAnswer(answered)).toBe(false);
    vi.mocked(service.received).mockResolvedValue({ ...theirs, id: 'x', status: 'received' });
    expect(await state.answer({ ...theirs, id: 'x' }, true)).toBe(true);
    expect(service.received).toHaveBeenCalledWith('x', expect.any(AbortSignal));
  });
  it('reads the receipts of an earlier deal named by the page, without offering uploads', async () => {
    const old = { ...deal, id: 'old', status: 'completed' as const, holdsReservation: false };
    const current = { ...deal, id: 'new' };
    vi.mocked(chatService.conversation).mockResolvedValue({
      ...row,
      deal: current,
      dealHistory: [current, old],
    });
    vi.mocked(service.list).mockResolvedValue([
      { ...receipt, dealId: 'old' },
      { ...receipt, id: 'now', dealId: 'new' },
    ]);
    const { state, shown } = await start('buyer', 'old');
    expect(state.previous.value).toBe(true);
    expect(state.shown.value.map((item) => item.id)).toEqual(['receipt']);
    expect(state.eligible.value).toBe(false);
    expect(state.canCorrect(state.shown.value[0]!)).toBe(false);
    shown.value = '';
    await flush();
    expect(state.shown.value.map((item) => item.id)).toEqual(['now']);
    expect(state.eligible.value).toBe(true);
  });
  it('cleans previews if polling reports cancellation, and clears evidence after loss of access', async () => {
    const { state, chat } = await start();
    await state.select(new File(['x'], 'x.png'));
    chat.conversation.value = withDeal({ ...deal, status: 'cancelled' });
    await flush();
    expect(state.preview.value).toBe('');
    expect(revoke).toHaveBeenCalled();
    expect(state.evidences.value).toEqual([receipt]);
    vi.mocked(service.list).mockRejectedValue(new ApiError('Forbidden', 403));
    await state.refresh();
    expect(state.evidences.value).toEqual([]);
    expect(state.error.value).toBe(403);
  });
  it('aborts private image downloads and discards late responses after leaving', async () => {
    let done!: (value: Blob) => void;
    vi.mocked(service.image).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    const image = scope.run(() => usePrivateEvidenceImage('receipt'))!;
    const pending = image.load();
    const signal = vi.mocked(service.image).mock.calls[0]![1]!;
    scope.stop();
    expect(signal.aborted).toBe(true);
    done(new Blob(['x'], { type: 'image/png' }));
    await pending;
    expect(create).not.toHaveBeenCalled();
    expect(image.url.value).toBe('');
  });
  it('revokes private image object URLs after displaying them', async () => {
    vi.mocked(service.image).mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
    const image = scope.run(() => usePrivateEvidenceImage('receipt'))!;
    await image.load();
    expect(image.url.value).toBe('blob:temporary');
    scope.stop();
    expect(revoke).toHaveBeenCalledWith('blob:temporary');
  });
});

describe('preview decoding cleanup', () => {
  it('revokes the provisional URL if decoding fails', async () => {
    const { state } = await start();
    vi.mocked(decodeEvidence).mockRejectedValueOnce(new Error('Corrupt'));
    await state.select(new File(['x'], 'x.png'));
    expect(state.validationError.value).toBe('invalid');
    expect(state.file.value).toBeNull();
    expect(revoke).toHaveBeenCalledWith('blob:temporary');
  });
  it('revokes a pending preview on unmount and ignores late decoding', async () => {
    const { state } = await start();
    let done!: () => void;
    vi.mocked(decodeEvidence).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    const pending = state.select(new File(['x'], 'x.png'));
    await flush();
    scope.stop();
    expect(revoke).toHaveBeenCalledWith('blob:temporary');
    done();
    await pending;
    expect(state.preview.value).toBe('');
    expect(state.file.value).toBeNull();
  });
});
