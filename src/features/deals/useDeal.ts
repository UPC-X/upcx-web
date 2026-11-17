import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { dealService } from '@/services/dealService';
import { ApiError } from '@/services/apiClient';
import type { useConversation } from '@/features/chats/useConversation';
import { isOpenDeal, type Deal, type DealDraft, type DealErrors } from '@/types/deal';
import { dealInput, validateCancellation, validateDeal } from './validation';
/** Mirrors upcx.deals.max-unsuccessful: cancelled or no-show deals after which a conversation takes no more proposals. */
export const MAX_UNSUCCESSFUL_DEALS = 3;
/** Mirrors upcx.deals.no-show-wait: how long after the meeting time a participant waits before reporting a no-show. A deal without a time has no no-show. */
export const NO_SHOW_WAIT_MS = 15 * 60_000;
const CLOCK_MS = 30_000;
export type DealAction = 'propose' | 'reschedule' | 'accept' | 'cancel' | 'noShow';
const pad = (value: number) => String(value).padStart(2, '0');
export function useDeal(chat: ReturnType<typeof useConversation>, studentId: string) {
  const draft = reactive<DealDraft>({
    price: '',
    campus: '',
    withMeeting: false,
    meetingPoint: '',
    date: '',
    time: '',
  });
  const cancelReason = ref('');
  const errors = ref<DealErrors>({}),
    actionError = ref<number | null>(null),
    actionCode = ref<string | null>(null),
    busy = ref(false),
    rescheduling = ref(false),
    now = ref(Date.now());
  let disposed = false;
  // Time alone opens the no-show report and closes acceptance, so the composable keeps its own clock.
  const clock = setInterval(() => (now.value = Date.now()), CLOCK_MS);
  const deal = computed(() => chat.conversation.value?.deal ?? null);
  const open = computed(() => isOpenDeal(deal.value));
  const member = computed(() => {
    const row = chat.conversation.value;
    return !!row && [row.buyerId, row.sellerId].includes(studentId);
  });
  const unsuccessful = computed(
    () =>
      (chat.conversation.value?.dealHistory ?? []).filter((row) =>
        ['cancelled', 'no_show'].includes(row.status),
      ).length,
  );
  const attemptsLeft = computed(() => Math.max(0, MAX_UNSUCCESSFUL_DEALS - unsuccessful.value));
  // A new coordination opens once the previous one closed, while the listing is available and attempts remain.
  // A closed contact still lets an open deal be cancelled, confirmed or closed, but it takes no new terms.
  const contactOpen = computed(() => !chat.conversation.value?.contactClosed);
  const canPropose = computed(
    () =>
      member.value &&
      contactOpen.value &&
      !open.value &&
      attemptsLeft.value > 0 &&
      chat.conversation.value?.listingStatus === 'available',
  );
  const ownAccepted = computed(
    () =>
      !!deal.value &&
      (studentId === chat.conversation.value?.buyerId
        ? deal.value.buyerAccepted
        : deal.value.sellerAccepted),
  );
  const meetingPassed = computed(
    () => !!deal.value?.meetingAt && Date.parse(deal.value.meetingAt) <= now.value,
  );
  const canAccept = computed(
    () =>
      member.value &&
      contactOpen.value &&
      deal.value?.status === 'proposed' &&
      !ownAccepted.value &&
      !meetingPassed.value &&
      chat.conversation.value?.listingStatus === 'available',
  );
  const canCancel = computed(() => member.value && open.value);
  const confirmed = computed(() => !!deal.value?.buyerConfirmed || !!deal.value?.sellerConfirmed);
  // New terms are accepted while the deal is open, before anyone confirms it, and while the listing is still free for it.
  const canReschedule = computed(
    () =>
      member.value &&
      contactOpen.value &&
      open.value &&
      !confirmed.value &&
      (chat.conversation.value?.listingStatus === 'available' || !!deal.value?.holdsReservation),
  );
  /** When an agreed meeting nobody confirmed can be reported as a no-show, or null if it cannot. */
  const noShowFrom = computed(() =>
    deal.value?.status === 'agreed' && !confirmed.value && deal.value.meetingAt
      ? Date.parse(deal.value.meetingAt) + NO_SHOW_WAIT_MS
      : null,
  );
  const canReportNoShow = computed(
    () => member.value && noShowFrom.value !== null && now.value >= noShowFrom.value,
  );
  const blocked = computed(() => busy.value || chat.sending.value || chat.mutating.value);
  function prefill(from: Pick<Deal, 'price' | 'campus' | 'meetingPoint'>) {
    draft.price = String(from.price);
    draft.campus = from.campus;
    draft.withMeeting = false;
    draft.meetingPoint = from.meetingPoint ?? '';
    draft.date = '';
    draft.time = '';
  }
  // Fixing a meeting proposes tomorrow at noon; the place comes from the campus suggestions.
  watch(
    () => draft.withMeeting,
    (on) => {
      if (!on || draft.date || draft.time) return;
      const at = new Date(now.value + 86_400_000);
      draft.date = [at.getFullYear(), pad(at.getMonth() + 1), pad(at.getDate())].join('-');
      draft.time = '12:00';
    },
  );
  // A first proposal starts from the listing; the next one, from the terms of the deal that just closed.
  watch(
    [() => chat.conversation.value?.listingId, () => deal.value?.id, open],
    ([listing, latest, isOpen], previous) => {
      const row = chat.conversation.value;
      if (!row || rescheduling.value) return;
      if (!row.deal) {
        if (listing !== previous?.[0]) {
          draft.price = String(row.price);
          draft.campus = row.campus;
        }
      } else if (!isOpen && (latest !== previous?.[1] || previous?.[2] !== false))
        prefill(row.deal);
    },
    { immediate: true },
  );
  watch(canReschedule, (value) => {
    if (!value) rescheduling.value = false;
  });
  function startReschedule() {
    const current = deal.value;
    if (!current || !canReschedule.value) return;
    prefill(current);
    if (current.meetingAt) {
      const at = new Date(current.meetingAt);
      draft.withMeeting = true;
      draft.date = [at.getFullYear(), pad(at.getMonth() + 1), pad(at.getDate())].join('-');
      draft.time = [pad(at.getHours()), pad(at.getMinutes())].join(':');
    }
    errors.value = {};
    actionError.value = null;
    actionCode.value = null;
    rescheduling.value = true;
  }
  function cancelReschedule() {
    rescheduling.value = false;
    errors.value = {};
    actionError.value = null;
    actionCode.value = null;
  }
  async function run(action: DealAction) {
    const row = chat.conversation.value,
      current = deal.value;
    if (disposed || blocked.value || !row) return false;
    const allowed = {
      propose: canPropose,
      reschedule: canReschedule,
      accept: canAccept,
      cancel: canCancel,
      noShow: canReportNoShow,
    }[action].value;
    if (!allowed) return false;
    if (action === 'propose' || action === 'reschedule') {
      errors.value = validateDeal(draft, row.campus);
      if (Object.keys(errors.value).length) return false;
    } else if (action === 'cancel') {
      errors.value = validateCancellation(cancelReason.value);
      if (errors.value.reason) return false;
    }
    busy.value = true;
    actionError.value = null;
    actionCode.value = null;
    const id = row.id,
      dealId = current?.id ?? '';
    try {
      const next = await chat.mutate((signal) => {
        if (action === 'propose') return dealService.propose(id, dealInput(draft), signal);
        if (action === 'reschedule')
          return dealService.update(id, dealId, dealInput(draft), signal);
        if (action === 'accept') return dealService.accept(id, dealId, current!.revision, signal);
        if (action === 'cancel')
          return dealService.cancel(id, dealId, cancelReason.value.trim(), signal);
        return dealService.noShow(id, dealId, signal);
      });
      if (next && !disposed) {
        if (action === 'reschedule') rescheduling.value = false;
        if (action === 'cancel') cancelReason.value = '';
      }
      return !!next && !disposed;
    } catch (cause) {
      if (!disposed) {
        actionError.value = cause instanceof ApiError ? cause.status : 0;
        actionCode.value = cause instanceof ApiError ? (cause.code ?? null) : null;
        if (![401, 403, 404].includes(actionError.value)) await chat.load(true);
      }
      return false;
    } finally {
      if (!disposed) busy.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    clearInterval(clock);
    Object.assign(draft, {
      price: '',
      campus: '',
      withMeeting: false,
      meetingPoint: '',
      date: '',
      time: '',
    });
    cancelReason.value = '';
  });
  return {
    draft,
    cancelReason,
    errors,
    actionError,
    actionCode,
    busy,
    blocked,
    deal,
    open,
    attemptsLeft,
    canPropose,
    canAccept,
    canCancel,
    canReschedule,
    canReportNoShow,
    noShowFrom,
    meetingPassed,
    rescheduling,
    ownAccepted,
    startReschedule,
    cancelReschedule,
    run,
  };
}
