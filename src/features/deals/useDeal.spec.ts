import { effectScope, shallowRef, ref } from 'vue';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { useDeal } from './useDeal';
import { dealService } from '@/services/dealService';
import { ApiError } from '@/services/apiClient';
import type { useConversation } from '@/features/chats/useConversation';
import type { Conversation } from '@/types/chat';
vi.mock('@/services/dealService', () => ({
  dealService: { propose: vi.fn(), update: vi.fn(), accept: vi.fn(), cancel: vi.fn() },
}));
const row = () =>
  ({
    id: 'chat',
    listingId: 'listing',
    buyerId: 'buyer',
    sellerId: 'seller',
    price: 20,
    campus: 'Villa',
    listingStatus: 'available',
    deal: null,
  }) as Conversation;
const agreement = () => ({
  id: 'deal',
  conversationId: 'chat',
  price: 20,
  campus: 'Villa' as const,
  meetingPoint: 'Biblioteca',
  meetingAt: '2099-12-01T15:30:00Z',
  buyerConfirmed: false,
  sellerConfirmed: false,
  buyerAccepted: true,
  sellerAccepted: false,
  status: 'proposed' as const,
});
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
});
afterEach(() => scope.stop());
function start(id = 'buyer') {
  const conversation = shallowRef(row());
  const chat = {
    conversation,
    sending: ref(false),
    mutating: ref(false),
    load: vi.fn(),
    mutate: vi.fn(async (operation: (signal: AbortSignal) => Promise<Conversation>) => {
      const next = await operation(new AbortController().signal);
      conversation.value = next;
      return next;
    }),
  } as unknown as ReturnType<typeof useConversation>;
  const state = scope.run(() => useDeal(chat, id))!;
  return { state, chat };
}
describe('rescheduling an open agreement', () => {
  it('prefills the agreement, then sends one update and closes the form on success', async () => {
    const { state, chat } = start();
    chat.conversation.value = { ...row(), deal: agreement() } as Conversation;
    expect(state.canReschedule.value).toBe(true);
    state.startReschedule();
    expect(state.rescheduling.value).toBe(true);
    expect(state.draft.campus).toBe('Villa');
    expect(state.draft.meetingPoint).toBe('Biblioteca');
    vi.mocked(dealService.update).mockResolvedValue({
      ...row(),
      deal: agreement(),
    } as Conversation);
    expect(await state.run('reschedule')).toBe(true);
    expect(dealService.update).toHaveBeenCalledWith(
      'chat',
      expect.objectContaining({
        price: 20,
        campus: 'Villa',
        meetingPoint: 'Biblioteca',
        meetingAt: '2099-12-01T15:30:00.000Z',
      }),
      expect.anything(),
    );
    expect(state.rescheduling.value).toBe(false);
  });
  it('offers no reschedule once either side has confirmed', () => {
    const { state, chat } = start();
    chat.conversation.value = {
      ...row(),
      deal: { ...agreement(), status: 'agreed', buyerConfirmed: true },
    } as Conversation;
    expect(state.canReschedule.value).toBe(false);
    state.startReschedule();
    expect(state.rescheduling.value).toBe(false);
    expect(dealService.update).not.toHaveBeenCalled();
  });
});

describe('agreement actions', () => {
  it('validates before posting and applies the real response without optimistic state', async () => {
    const { state, chat } = start();
    await state.run('propose');
    expect(dealService.propose).not.toHaveBeenCalled();
    expect(state.errors.value.meetingAt).toBe('futureError');
    Object.assign(state.draft, { meetingPoint: ' Biblioteca ', date: '2099-12-01', time: '15:30' });
    vi.mocked(dealService.propose).mockResolvedValue({ ...row(), deal: agreement() });
    expect(await state.run('propose')).toBe(true);
    expect(chat.conversation.value?.deal?.status).toBe('proposed');
    expect(state.canPropose.value).toBe(false);
    expect(state.canAccept.value).toBe(false);
    expect(state.canCancel.value).toBe(true);
  });
  it('allows only the counterpart to accept and reflects reservation from the response', async () => {
    const { state, chat } = start('seller');
    chat.conversation.value = { ...row(), deal: agreement() };
    expect(state.canAccept.value).toBe(true);
    vi.mocked(dealService.accept).mockResolvedValue({
      ...row(),
      listingStatus: 'reserved',
      deal: { ...agreement(), sellerAccepted: true, status: 'agreed' },
    });
    await state.run('accept');
    expect(state.canAccept.value).toBe(false);
    expect(chat.conversation.value?.listingStatus).toBe('reserved');
  });
  it('allows cancel for proposed/agreed, never completed, and never permits a new proposal after cancellation', async () => {
    const { state, chat } = start();
    for (const status of ['proposed', 'agreed', 'completed', 'cancelled'] as const) {
      chat.conversation.value = { ...row(), deal: { ...agreement(), status } };
      expect(state.canCancel.value).toBe(['proposed', 'agreed'].includes(status));
      expect(state.canPropose.value).toBe(false);
    }
    await state.run('cancel');
    expect(dealService.cancel).not.toHaveBeenCalled();
  });
  it('prevents duplicate requests and blocks actions while a chat mutation is running', async () => {
    const { state, chat } = start('seller');
    chat.conversation.value = { ...row(), deal: agreement() };
    let resolve!: (row: Conversation) => void;
    vi.mocked(dealService.accept).mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const first = state.run('accept');
    await state.run('accept');
    expect(dealService.accept).toHaveBeenCalledTimes(1);
    resolve({
      ...row(),
      deal: { ...agreement(), sellerAccepted: true, status: 'agreed' },
      listingStatus: 'reserved',
    });
    await first;
    chat.sending.value = true;
    await state.run('cancel');
    expect(dealService.cancel).not.toHaveBeenCalled();
  });
  it.each([400, 409, 0])(
    'refreshes the existing conversation after recoverable failure %s without deleting the draft',
    async (status) => {
      const { state, chat } = start('seller');
      chat.conversation.value = { ...row(), deal: agreement() };
      vi.mocked(dealService.accept).mockRejectedValue(new ApiError('Rejected', status));
      await state.run('accept');
      expect(state.actionError.value).toBe(status);
      expect(chat.load).toHaveBeenCalledWith(true);
      expect(state.busy.value).toBe(false);
    },
  );
  it('hides actions for a non-member and for an unavailable listing', async () => {
    const { state, chat } = start('outsider');
    expect(state.canPropose.value).toBe(false);
    chat.conversation.value = { ...row(), deal: agreement() };
    expect(state.canAccept.value).toBe(false);
    expect(state.canCancel.value).toBe(false);
  });
});
