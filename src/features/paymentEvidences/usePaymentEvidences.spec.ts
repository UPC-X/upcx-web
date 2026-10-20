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
vi.mock('@/services/chatService', () => ({
  chatService: { conversation: vi.fn(), send: vi.fn() },
}));
vi.mock('@/services/paymentEvidenceService', () => ({
  paymentEvidenceService: { list: vi.fn(), upload: vi.fn(), reservation: vi.fn(), image: vi.fn() },
}));
vi.mock('./validation', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  validateEvidence: vi.fn(),
  decodeEvidence: vi.fn(),
}));
const receipt = {
  id: 'receipt',
  conversationId: 'chat',
  dealId: 'deal',
  authorId: 'buyer',
  createdAt: '2026-10-08T12:00:00Z',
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
  createdAt: receipt.createdAt,
  lastActivityAt: receipt.createdAt,
  unreadCount: 0,
  reviews: [],
  messages: [],
  deal: {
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
  },
};
const flush = async () => {
  for (let i = 0; i < 8; i++) await nextTick();
};
let scope: ReturnType<typeof effectScope>;
const create = vi.fn(),
  revoke = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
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
  vi.mocked(service.reservation).mockResolvedValue({ status: 'reserved', reservedDealId: 'deal' });
  vi.mocked(validateEvidence).mockResolvedValue({ width: 10, height: 10 });
  vi.mocked(decodeEvidence).mockResolvedValue();
  vi.mocked(service.upload).mockResolvedValue(receipt);
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
async function start() {
  const chat = scope.run(() => useConversation('chat', 'buyer'))!;
  const state = scope.run(() => usePaymentEvidences(chat, ref(true)))!;
  await chat.load();
  await flush();
  return { chat, state };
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
  it.each(['proposed', 'cancelled', 'completed'] as const)(
    'allows reads, blocks uploads in %s state',
    async (status) => {
      vi.mocked(chatService.conversation).mockResolvedValue({
        ...row,
        deal: { ...row.deal!, status },
      });
      const { state } = await start();
      expect(state.evidences.value).toEqual([receipt]);
      expect(state.canUpload.value).toBe(false);
      await state.select(new File(['x'], 'x.png'));
      await state.upload();
      expect(service.upload).not.toHaveBeenCalled();
    },
  );
  it('requires the reservation to belong to this exact agreement', async () => {
    vi.mocked(service.reservation).mockResolvedValue({
      status: 'reserved',
      reservedDealId: 'other',
    });
    const { state } = await start();
    expect(state.canUpload.value).toBe(false);
  });
  it('rechecks reservation at submission, avoids duplicates and serializes with chat mutations', async () => {
    const { state, chat } = await start();
    await state.select(new File(['x'], 'x.png'));
    let done!: (value: typeof receipt) => void;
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
    expect(chatService.send).not.toHaveBeenCalled();
    done(receipt);
    expect(await pending).toBe(true);
    expect(state.success.value).toBe(true);
    expect(state.file.value).toBeNull();
    expect(revoke).toHaveBeenCalled();
  });
  it('does not POST after a reservation conflict detected just before submission', async () => {
    const { state } = await start();
    await state.select(new File(['x'], 'x.png'));
    vi.mocked(service.reservation).mockResolvedValue({ status: 'available', reservedDealId: null });
    expect(await state.upload()).toBe(false);
    expect(state.actionError.value).toBe(409);
    expect(service.upload).not.toHaveBeenCalled();
  });
  it('cleans previews if polling reports cancellation, and clears evidence after loss of access', async () => {
    const { state, chat } = await start();
    await state.select(new File(['x'], 'x.png'));
    chat.conversation.value = { ...row, deal: { ...row.deal!, status: 'cancelled' } };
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
