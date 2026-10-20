import { effectScope, nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useConversation, CHAT_POLL_MS } from '@/features/chats/useConversation';
import { chatService } from '@/services/chatService';
import { closeoutService as service } from '@/services/closeoutService';
import { useCloseout } from './useCloseout';
import { ApiError } from '@/services/apiClient';
import type { Conversation } from '@/types/chat';
vi.mock('@/services/chatService', () => ({
  chatService: { conversation: vi.fn(), send: vi.fn() },
}));
vi.mock('@/services/closeoutService', () => ({
  closeoutService: { confirm: vi.fn(), review: vi.fn() },
}));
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
  createdAt: '2026-10-08T12:00:00Z',
  lastActivityAt: '2026-10-08T12:00:00Z',
  unreadCount: 0,
  messages: [],
  reviews: [],
  deal: {
    id: 'deal',
    conversationId: 'chat',
    price: 18,
    campus: 'Villa',
    meetingPoint: 'Biblioteca',
    meetingAt: '2099-01-01T10:00:00Z',
    buyerAccepted: true,
    sellerAccepted: true,
    buyerConfirmed: false,
    sellerConfirmed: false,
    status: 'agreed',
  },
};
const review = {
  id: 'review',
  dealId: 'deal',
  reviewerId: 'buyer',
  rating: 5,
  comment: 'Gracias',
  createdAt: row.createdAt,
};
const completed = (): Conversation => ({
  ...row,
  listingStatus: 'sold',
  deal: { ...row.deal!, buyerConfirmed: true, sellerConfirmed: true, status: 'completed' },
});
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  scope = effectScope();
  vi.mocked(chatService.conversation).mockResolvedValue(row);
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});
async function start(student = 'buyer') {
  const chat = scope.run(() => useConversation('chat', student))!;
  const state = scope.run(() => useCloseout(chat, student))!;
  await chat.load();
  return { chat, state };
}
describe('server-owned closeout state', () => {
  it('keeps agreed after one confirmation and waits for server completion through existing polling', async () => {
    const { state, chat } = await start();
    vi.mocked(service.confirm).mockResolvedValue({
      ...row,
      deal: { ...row.deal!, buyerConfirmed: true },
    });
    expect(await state.run('confirm')).toBe(true);
    expect(chat.conversation.value?.deal?.status).toBe('agreed');
    expect(state.canConfirm.value).toBe(false);
    expect(state.canReview.value).toBe(false);
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    expect(state.canReview.value).toBe(true);
    expect(chat.conversation.value?.listingStatus).toBe('sold');
  });
  it('uses seller_confirmed for the seller perspective', async () => {
    const { state } = await start('seller');
    vi.mocked(service.confirm).mockResolvedValue({
      ...row,
      deal: { ...row.deal!, sellerConfirmed: true },
    });
    await state.run('confirm');
    expect(state.ownConfirmed.value).toBe(true);
    expect(state.canConfirm.value).toBe(false);
  });
  it.each(['proposed', 'cancelled'] as const)(
    'blocks confirm and review for %s',
    async (status) => {
      vi.mocked(chatService.conversation).mockResolvedValue({
        ...row,
        deal: { ...row.deal!, status },
      });
      const { state } = await start();
      await state.run('confirm');
      await state.run('review');
      expect(service.confirm).not.toHaveBeenCalled();
      expect(service.review).not.toHaveBeenCalled();
    },
  );
  it('blocks confirm/review without an agreement or for an outsider', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue({ ...row, deal: null });
    const { state } = await start();
    expect(state.canConfirm.value).toBe(false);
    expect(state.canReview.value).toBe(false);
    const outsider = await start('outsider');
    expect(outsider.chat.error.value).toBe(403);
    expect(outsider.state.canConfirm.value).toBe(false);
  });
  it('validates, sends trimmed text and shows success only for a persisted own review', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    const { state, chat } = await start();
    await state.run('review');
    expect(service.review).not.toHaveBeenCalled();
    expect(state.errors.value).toEqual({ rating: 'ratingError', comment: 'commentError' });
    state.draft.rating = 5;
    state.draft.comment = ' Gracias ';
    vi.mocked(service.review).mockResolvedValue({ ...completed(), reviews: [review] });
    expect(await state.run('review')).toBe(true);
    expect(service.review).toHaveBeenCalledWith(
      'chat',
      { rating: 5, comment: 'Gracias' },
      expect.any(AbortSignal),
    );
    expect(state.reviewSuccess.value).toBe(true);
    expect(state.canReview.value).toBe(false);
    await state.run('review');
    expect(service.review).toHaveBeenCalledTimes(1);
    expect(chat.conversation.value?.reviews).toEqual([review]);
  });
  it('does not claim review success when the successful response lacks a persisted review', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    const { state } = await start();
    state.draft.rating = 5;
    state.draft.comment = 'Gracias';
    vi.mocked(service.review).mockResolvedValue(completed());
    expect(await state.run('review')).toBe(false);
    expect(state.reviewSuccess.value).toBe(false);
    expect(state.draft.comment).toBe('Gracias');
  });
  it('serializes duplicate confirmation and concurrent chat operations, aborts on leaving', async () => {
    const { state, chat } = await start();
    let done!: (value: Conversation) => void;
    vi.mocked(service.confirm).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    const pending = state.run('confirm');
    await state.run('confirm');
    chat.draft.value = 'hello';
    await chat.send();
    expect(service.confirm).toHaveBeenCalledTimes(1);
    expect(chatService.send).not.toHaveBeenCalled();
    const signal = vi.mocked(service.confirm).mock.calls[0]![1]!;
    scope.stop();
    expect(signal.aborted).toBe(true);
    done(completed());
    expect(await pending).toBe(false);
    expect(chat.conversation.value).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it('prevents a second review request while the first is in flight', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    const { state } = await start();
    state.draft.rating = 5;
    state.draft.comment = 'Gracias';
    let done!: (value: Conversation) => void;
    vi.mocked(service.review).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    const pending = state.run('review');
    await state.run('review');
    expect(service.review).toHaveBeenCalledTimes(1);
    done({ ...completed(), reviews: [review] });
    await pending;
  });
  it('refreshes after 409, retains the draft, and discovers a review from another tab', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    const { state } = await start();
    state.draft.rating = 5;
    state.draft.comment = 'draft';
    vi.mocked(service.review).mockRejectedValueOnce(new ApiError('Duplicate', 409));
    vi.mocked(chatService.conversation).mockResolvedValue({ ...completed(), reviews: [review] });
    await state.run('review');
    expect(state.actionError.value).toBe(409);
    expect(state.reviewSuccess.value).toBe(false);
    expect(state.draft.comment).toBe('draft');
    expect(state.canReview.value).toBe(false);
  });
  it.each([401, 403, 404])('clears protected data after a rejected mutation %s', async (status) => {
    const { state, chat } = await start();
    vi.mocked(service.confirm).mockRejectedValueOnce(new ApiError('Rejected', status));
    await state.run('confirm');
    expect(state.actionError.value).toBe(status);
    expect(chat.conversation.value).toBeNull();
  });
  it('does not discard a review draft during polling', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    const { state } = await start();
    state.draft.rating = 4;
    state.draft.comment = 'draft';
    await vi.advanceTimersByTimeAsync(CHAT_POLL_MS);
    await nextTick();
    expect(state.draft).toEqual({ rating: 4, comment: 'draft' });
  });
});
