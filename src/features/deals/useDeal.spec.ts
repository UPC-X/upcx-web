import { effectScope, nextTick, shallowRef, ref } from 'vue';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { NO_SHOW_WAIT_MS, useDeal } from './useDeal';
import { dealService } from '@/services/dealService';
import { ApiError } from '@/services/apiClient';
import type { useConversation } from '@/features/chats/useConversation';
import type { Conversation } from '@/types/chat';
import type { Deal } from '@/types/deal';
vi.mock('@/services/dealService', () => ({
  dealService: {
    propose: vi.fn(),
    update: vi.fn(),
    accept: vi.fn(),
    cancel: vi.fn(),
    noShow: vi.fn(),
  },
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
    continuous: false,
    deal: null,
    dealHistory: [],
  }) as unknown as Conversation;
const agreement = (): Deal => ({
  id: 'deal',
  conversationId: 'chat',
  price: 20,
  campus: 'Villa',
  meetingPoint: 'Biblioteca',
  meetingAt: '2099-12-01T15:30:00Z',
  buyerConfirmed: false,
  sellerConfirmed: false,
  buyerAccepted: true,
  sellerAccepted: false,
  status: 'proposed',
  revision: 1,
  createdAt: '2026-10-08T10:00:00Z',
  updatedAt: '2026-10-08T10:00:00Z',
  holdsReservation: false,
  events: [],
  reviews: [],
});
/** A conversation whose deals are listed newest first, as the API sends them. */
function withDeals(deals: Deal[], extra: Partial<Conversation> = {}): Conversation {
  return { ...row(), deal: deals[0] ?? null, dealHistory: deals, ...extra };
}
const closed = (id: string, status: Deal['status']): Deal => ({ ...agreement(), id, status });
let scope: ReturnType<typeof effectScope>;
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
});
afterEach(() => {
  scope.stop();
  vi.useRealTimers();
});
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
  it('prefills the agreement, then sends one update for that deal and closes the form on success', async () => {
    const { state, chat } = start();
    chat.conversation.value = withDeals([agreement()]);
    expect(state.canReschedule.value).toBe(true);
    state.startReschedule();
    expect(state.rescheduling.value).toBe(true);
    expect(state.draft.campus).toBe('Villa');
    expect(state.draft.meetingPoint).toBe('Biblioteca');
    vi.mocked(dealService.update).mockResolvedValue(withDeals([agreement()]));
    expect(await state.run('reschedule')).toBe(true);
    expect(dealService.update).toHaveBeenCalledWith(
      'chat',
      'deal',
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
    chat.conversation.value = withDeals([
      { ...agreement(), status: 'agreed', buyerConfirmed: true },
    ]);
    expect(state.canReschedule.value).toBe(false);
    state.startReschedule();
    expect(state.rescheduling.value).toBe(false);
    expect(dealService.update).not.toHaveBeenCalled();
  });
  it('reschedules a reserved listing only from the deal that holds the reservation', async () => {
    const { state, chat } = start();
    chat.conversation.value = withDeals([{ ...agreement(), status: 'agreed' }], {
      listingStatus: 'reserved',
    });
    expect(state.canReschedule.value).toBe(false);
    chat.conversation.value = withDeals([
      { ...agreement(), status: 'agreed', holdsReservation: true },
    ]);
    chat.conversation.value = { ...chat.conversation.value, listingStatus: 'reserved' };
    expect(state.canReschedule.value).toBe(true);
    await nextTick();
    state.startReschedule();
    chat.conversation.value = withDeals([closed('deal', 'cancelled')]);
    await nextTick();
    expect(state.rescheduling.value).toBe(false);
  });
});

describe('agreement actions', () => {
  it('validates before posting and applies the real response without optimistic state', async () => {
    const { state, chat } = start();
    state.draft.withMeeting = true;
    await nextTick();
    // Fixing a meeting proposes tomorrow at noon.
    expect(state.draft.time).toBe('12:00');
    state.draft.date = '';
    await state.run('propose');
    expect(dealService.propose).not.toHaveBeenCalled();
    expect(state.errors.value.meetingAt).toBe('futureError');
    Object.assign(state.draft, {
      price: '0',
      meetingPoint: ' Biblioteca ',
      date: '2099-12-01',
      time: '15:30',
    });
    vi.mocked(dealService.propose).mockResolvedValue(withDeals([agreement()]));
    expect(await state.run('propose')).toBe(true);
    expect(dealService.propose).toHaveBeenCalledWith(
      'chat',
      expect.objectContaining({ price: 0, meetingPoint: 'Biblioteca' }),
      expect.anything(),
    );
    expect(chat.conversation.value?.deal?.status).toBe('proposed');
    expect(state.canPropose.value).toBe(false);
    expect(state.canAccept.value).toBe(false);
    expect(state.canCancel.value).toBe(true);
  });
  it('closes a deal on its price alone: no no-show, no passed meeting, and a change keeps it so', async () => {
    const { state, chat } = start();
    vi.mocked(dealService.propose).mockResolvedValue(withDeals([agreement()]));
    expect(await state.run('propose')).toBe(true);
    expect(vi.mocked(dealService.propose).mock.calls[0]![1]).toEqual({
      price: 20,
      campus: 'Villa',
    });
    const priceOnly = {
      ...agreement(),
      status: 'agreed' as const,
      sellerAccepted: true,
      meetingPoint: null,
      meetingAt: null,
    };
    chat.conversation.value = withDeals([priceOnly]);
    expect(state.meetingPassed.value).toBe(false);
    expect(state.noShowFrom.value).toBeNull();
    expect(state.canReportNoShow.value).toBe(false);
    state.startReschedule();
    expect(state.draft.withMeeting).toBe(false);
    expect(state.draft.meetingPoint).toBe('');
  });
  it('lets only the counterpart accept, naming the deal and the revision on screen', async () => {
    const { state, chat } = start('seller');
    chat.conversation.value = withDeals([{ ...agreement(), revision: 3 }]);
    expect(state.canAccept.value).toBe(true);
    vi.mocked(dealService.accept).mockResolvedValue(
      withDeals(
        [{ ...agreement(), sellerAccepted: true, status: 'agreed', holdsReservation: true }],
        { listingStatus: 'reserved' },
      ),
    );
    await state.run('accept');
    expect(dealService.accept).toHaveBeenCalledWith('chat', 'deal', 3, expect.anything());
    expect(state.canAccept.value).toBe(false);
    expect(chat.conversation.value?.deal?.holdsReservation).toBe(true);
  });
  it('does not offer to accept a proposal whose meeting time has passed', () => {
    const { state, chat } = start('seller');
    chat.conversation.value = withDeals([{ ...agreement(), meetingAt: '2000-01-01T10:00:00Z' }]);
    expect(state.meetingPassed.value).toBe(true);
    expect(state.canAccept.value).toBe(false);
    expect(state.canReschedule.value).toBe(true);
  });
  it('cancels open deals with an optional trimmed reason of up to 300 characters', async () => {
    const { state, chat } = start();
    for (const status of ['proposed', 'agreed', 'completed', 'cancelled', 'no_show'] as const) {
      chat.conversation.value = withDeals([{ ...agreement(), status }]);
      expect(state.canCancel.value).toBe(['proposed', 'agreed'].includes(status));
    }
    chat.conversation.value = withDeals([agreement()]);
    state.cancelReason.value = 'x'.repeat(301);
    expect(await state.run('cancel')).toBe(false);
    expect(state.errors.value.reason).toBe('reasonError');
    expect(dealService.cancel).not.toHaveBeenCalled();
    state.cancelReason.value = '  No podré ir  ';
    vi.mocked(dealService.cancel).mockResolvedValue(withDeals([closed('deal', 'cancelled')]));
    expect(await state.run('cancel')).toBe(true);
    expect(dealService.cancel).toHaveBeenCalledWith(
      'chat',
      'deal',
      'No podré ir',
      expect.anything(),
    );
    expect(state.cancelReason.value).toBe('');
  });
  it('opens a new proposal after a cancellation or a no-show, until three fell through', () => {
    const { state, chat } = start();
    chat.conversation.value = withDeals([closed('b', 'no_show'), closed('a', 'cancelled')]);
    expect(state.canPropose.value).toBe(true);
    expect(state.attemptsLeft.value).toBe(1);
    chat.conversation.value = withDeals([
      closed('c', 'cancelled'),
      closed('b', 'no_show'),
      closed('a', 'cancelled'),
    ]);
    expect(state.attemptsLeft.value).toBe(0);
    expect(state.canPropose.value).toBe(false);
    chat.conversation.value = withDeals([agreement(), closed('a', 'cancelled')]);
    expect(state.canPropose.value).toBe(false);
  });
  it('lets a continuous offer coordinate another purchase, but not a sold single item', () => {
    const { state, chat } = start();
    const done = closed('deal', 'completed');
    chat.conversation.value = withDeals([done], { listingStatus: 'sold' });
    expect(state.canPropose.value).toBe(false);
    chat.conversation.value = withDeals([done], { listingStatus: 'available', continuous: true });
    expect(state.canPropose.value).toBe(true);
  });
  it('starts the next proposal from the terms of the deal that just closed', async () => {
    const { state, chat } = start();
    chat.conversation.value = withDeals([agreement()]);
    await nextTick();
    Object.assign(state.draft, { date: '2099-12-01', time: '15:30' });
    chat.conversation.value = withDeals([{ ...closed('deal', 'cancelled'), price: 18 }]);
    await nextTick();
    expect(state.draft).toEqual({
      price: '18',
      campus: 'Villa',
      withMeeting: false,
      meetingPoint: 'Biblioteca',
      date: '',
      time: '',
    });
    state.draft.meetingPoint = 'Cafetería';
    chat.conversation.value = withDeals([{ ...closed('deal', 'cancelled'), price: 18 }]);
    await nextTick();
    expect(state.draft.meetingPoint).toBe('Cafetería');
  });
  it('opens the no-show report once the waiting time after an unconfirmed agreed meeting is over', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-01-01T12:00:00Z'));
    const { state, chat } = start();
    const meeting = { ...agreement(), status: 'agreed' as const, sellerAccepted: true };
    chat.conversation.value = withDeals([{ ...meeting, meetingAt: '2030-01-01T11:50:00Z' }]);
    expect(state.noShowFrom.value).toBe(Date.parse('2030-01-01T11:50:00Z') + NO_SHOW_WAIT_MS);
    expect(state.canReportNoShow.value).toBe(false);
    await state.run('noShow');
    expect(dealService.noShow).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5 * 60_000);
    expect(state.canReportNoShow.value).toBe(true);
    vi.mocked(dealService.noShow).mockResolvedValue(withDeals([closed('deal', 'no_show')]));
    expect(await state.run('noShow')).toBe(true);
    expect(dealService.noShow).toHaveBeenCalledWith('chat', 'deal', expect.anything());
    chat.conversation.value = withDeals([
      { ...meeting, meetingAt: '2030-01-01T11:00:00Z', buyerConfirmed: true },
    ]);
    expect(state.noShowFrom.value).toBeNull();
    expect(state.canReportNoShow.value).toBe(false);
  });
  it('prevents duplicate requests and blocks actions while a chat mutation is running', async () => {
    const { state, chat } = start('seller');
    chat.conversation.value = withDeals([agreement()]);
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
    resolve(withDeals([{ ...agreement(), sellerAccepted: true, status: 'agreed' }]));
    await first;
    chat.sending.value = true;
    await state.run('cancel');
    expect(dealService.cancel).not.toHaveBeenCalled();
  });
  it.each([400, 409, 0])(
    'refreshes the existing conversation after recoverable failure %s, keeping the error code',
    async (status) => {
      const { state, chat } = start('seller');
      chat.conversation.value = withDeals([agreement()]);
      vi.mocked(dealService.accept).mockRejectedValue(
        status ? new ApiError('Rejected', status, 'deal.terms_changed') : new Error('offline'),
      );
      await state.run('accept');
      expect(state.actionError.value).toBe(status);
      expect(state.actionCode.value).toBe(status ? 'deal.terms_changed' : null);
      expect(chat.load).toHaveBeenCalledWith(true);
      expect(state.busy.value).toBe(false);
    },
  );
  it('takes no new terms once the contact closed, but an open deal can still close', () => {
    const { state, chat } = start();
    chat.conversation.value = { ...row(), contactClosed: true };
    expect(state.canPropose.value).toBe(false);
    chat.conversation.value = withDeals([agreement()], { contactClosed: true });
    expect(state.canAccept.value).toBe(false);
    expect(state.canReschedule.value).toBe(false);
    expect(state.canCancel.value).toBe(true);
  });
  it('hides actions for a non-member', async () => {
    const { state, chat } = start('outsider');
    expect(state.canPropose.value).toBe(false);
    chat.conversation.value = withDeals([agreement()]);
    expect(state.canAccept.value).toBe(false);
    expect(state.canCancel.value).toBe(false);
    expect(state.canReportNoShow.value).toBe(false);
  });
});
