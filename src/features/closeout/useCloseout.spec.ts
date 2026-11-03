import { effectScope, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useConversation, CHAT_POLL_MS } from '@/features/chats/useConversation';
import { chatService } from '@/services/chatService';
import { closeoutService as service } from '@/services/closeoutService';
import { useCloseout } from './useCloseout';
import { ApiError } from '@/services/apiClient';
import type { Conversation } from '@/types/chat';
import type { Deal } from '@/types/deal';
vi.mock('@/services/chatService', () => ({
  chatService: {
    conversation: vi.fn(),
    messages: vi.fn(),
    send: vi.fn(),
    forgetValidator: vi.fn(),
    markRead: vi.fn(),
  },
}));
vi.mock('@/features/chats/unreadStore', () => ({
  refreshUnread: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/services/closeoutService', () => ({
  closeoutService: { confirm: vi.fn(), review: vi.fn() },
}));
const agreed: Deal = {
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
  revision: 1,
  createdAt: '2026-10-08T12:00:00Z',
  updatedAt: '2026-10-08T12:00:00Z',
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
  createdAt: '2026-10-08T12:00:00Z',
  lastActivityAt: '2026-10-08T12:00:00Z',
  unreadCount: 0,
  contactClosed: false,
  blockedByMe: false,
  messages: [],
  reviews: [],
  deal: agreed,
  dealHistory: [agreed],
};
const review = {
  id: 'review',
  dealId: 'deal',
  reviewerId: 'buyer',
  rating: 5,
  comment: 'Gracias',
  createdAt: row.createdAt,
};
/** The conversation with deal as its latest one, as the API sends it. */
function latest(deal: Deal, base: Conversation = row): Conversation {
  return {
    ...base,
    deal,
    dealHistory: [deal, ...base.dealHistory.filter((item) => item.id !== deal.id)],
    reviews: deal.reviews,
  };
}
const completed = (): Conversation =>
  latest(
    { ...agreed, buyerConfirmed: true, sellerConfirmed: true, status: 'completed' },
    { ...row, listingStatus: 'sold' },
  );
const reviewed = (base: Conversation): Conversation =>
  latest({ ...base.deal!, reviews: [review] }, base);
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(chatService.markRead).mockResolvedValue(undefined);
  vi.mocked(chatService.messages).mockResolvedValue([]);
  vi.useFakeTimers();
  scope = effectScope();
  vi.mocked(chatService.conversation).mockResolvedValue(row);
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});
async function start(student = 'buyer', selected = '') {
  const chat = scope.run(() => useConversation('chat', student))!;
  const deal = ref(selected);
  const state = scope.run(() => useCloseout(chat, student, deal))!;
  await chat.load();
  return { chat, state, deal };
}
describe('server-owned closeout state', () => {
  it('keeps agreed after one confirmation and waits for server completion through existing polling', async () => {
    const { state, chat } = await start();
    vi.mocked(service.confirm).mockResolvedValue(latest({ ...agreed, buyerConfirmed: true }));
    expect(await state.run('confirm')).toBe(true);
    expect(service.confirm).toHaveBeenCalledWith('chat', 'deal', expect.any(AbortSignal));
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
    vi.mocked(service.confirm).mockResolvedValue(latest({ ...agreed, sellerConfirmed: true }));
    await state.run('confirm');
    expect(state.ownConfirmed.value).toBe(true);
    expect(state.canConfirm.value).toBe(false);
  });
  it('confirms a continuous offer without a reservation, but not a single item whose deal lost it', async () => {
    const unreserved = { ...agreed, holdsReservation: false };
    vi.mocked(chatService.conversation).mockResolvedValue(
      latest(unreserved, { ...row, listingStatus: 'available', continuous: true }),
    );
    const continuous = await start();
    expect(continuous.state.canConfirm.value).toBe(true);
    vi.mocked(chatService.conversation).mockResolvedValue(
      latest(unreserved, { ...row, listingStatus: 'available' }),
    );
    const single = await start();
    expect(single.state.canConfirm.value).toBe(false);
  });
  it.each(['proposed', 'cancelled', 'no_show'] as const)(
    'blocks confirm and review for %s',
    async (status) => {
      vi.mocked(chatService.conversation).mockResolvedValue(latest({ ...agreed, status }));
      const { state } = await start();
      await state.run('confirm');
      await state.run('review');
      expect(service.confirm).not.toHaveBeenCalled();
      expect(service.review).not.toHaveBeenCalled();
    },
  );
  it('blocks confirm/review without an agreement or for an outsider', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue({ ...row, deal: null, dealHistory: [] });
    const { state } = await start();
    expect(state.canConfirm.value).toBe(false);
    expect(state.canReview.value).toBe(false);
    const outsider = await start('outsider');
    expect(outsider.chat.error.value).toBe(403);
    expect(outsider.state.canConfirm.value).toBe(false);
  });
  it('sends the rating with an optional comment and shows success only for a persisted own review', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    const { state, chat } = await start();
    await state.run('review');
    expect(service.review).not.toHaveBeenCalled();
    expect(state.errors.value).toEqual({ rating: 'ratingError' });
    state.draft.rating = 5;
    state.draft.comment = 'x'.repeat(1001);
    await state.run('review');
    expect(state.errors.value).toEqual({ comment: 'commentError' });
    state.draft.comment = '';
    vi.mocked(service.review).mockResolvedValue(reviewed(completed()));
    expect(await state.run('review')).toBe(true);
    expect(service.review).toHaveBeenCalledWith(
      'chat',
      { dealId: 'deal', rating: 5, comment: '' },
      expect.any(AbortSignal),
    );
    expect(state.reviewSuccess.value).toBe(true);
    expect(state.canReview.value).toBe(false);
    await state.run('review');
    expect(service.review).toHaveBeenCalledTimes(1);
    expect(chat.conversation.value?.deal?.reviews).toEqual([review]);
  });
  it('reviews an earlier completed deal named by the page while a newer one is open', async () => {
    const old = { ...completed().deal!, id: 'old' };
    const current = { ...agreed, id: 'new', status: 'proposed' as const, holdsReservation: false };
    const history: Conversation = {
      ...row,
      listingStatus: 'available',
      continuous: true,
      deal: current,
      dealHistory: [current, old],
    };
    vi.mocked(chatService.conversation).mockResolvedValue(history);
    const { state, deal } = await start('buyer', 'old');
    expect(state.deal.value?.id).toBe('old');
    expect(state.previous.value).toBe(true);
    expect(state.canReview.value).toBe(true);
    state.draft.rating = 4;
    state.draft.comment = 'Puntual';
    vi.mocked(service.review).mockResolvedValue({
      ...history,
      dealHistory: [current, { ...old, reviews: [{ ...review, dealId: 'old', rating: 4 }] }],
    });
    expect(await state.run('review')).toBe(true);
    expect(service.review).toHaveBeenCalledWith(
      'chat',
      { dealId: 'old', rating: 4, comment: 'Puntual' },
      expect.any(AbortSignal),
    );
    expect(state.ownReview.value?.rating).toBe(4);
    deal.value = 'missing';
    await nextTick();
    expect(state.deal.value?.id).toBe('new');
    expect(state.reviewSuccess.value).toBe(false);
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
    const signal = vi.mocked(service.confirm).mock.calls[0]![2]!;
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
    done(reviewed(completed()));
    await pending;
  });
  it('refreshes after 409, keeps the code and the draft, and discovers a review from another tab', async () => {
    vi.mocked(chatService.conversation).mockResolvedValue(completed());
    const { state } = await start();
    state.draft.rating = 5;
    state.draft.comment = 'draft';
    vi.mocked(service.review).mockRejectedValueOnce(
      new ApiError('Duplicate', 409, 'review.duplicate'),
    );
    vi.mocked(chatService.conversation).mockResolvedValue(reviewed(completed()));
    await state.run('review');
    expect(state.actionError.value).toBe(409);
    expect(state.actionCode.value).toBe('review.duplicate');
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
