import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { dealService } from '@/services/dealService';
import { ApiError } from '@/services/apiClient';
import type { useConversation } from '@/features/chats/useConversation';
import type { DealDraft, DealErrors } from '@/types/deal';
import { dealInput, validateDeal } from './validation';
export function useDeal(chat: ReturnType<typeof useConversation>, studentId: string) {
  const draft = reactive<DealDraft>({
    price: '',
    campus: '',
    meetingPoint: '',
    date: '',
    time: '',
  });
  const errors = ref<DealErrors>({}),
    actionError = ref<number | null>(null),
    busy = ref(false),
    rescheduling = ref(false);
  let disposed = false;
  const deal = computed(() => chat.conversation.value?.deal ?? null);
  const member = computed(() => {
    const row = chat.conversation.value;
    return !!row && [row.buyerId, row.sellerId].includes(studentId);
  });
  const canPropose = computed(
    () => member.value && !deal.value && chat.conversation.value?.listingStatus === 'available',
  );
  const ownAccepted = computed(
    () =>
      !!deal.value &&
      (studentId === chat.conversation.value?.buyerId
        ? deal.value.buyerAccepted
        : deal.value.sellerAccepted),
  );
  const canAccept = computed(
    () =>
      member.value &&
      deal.value?.status === 'proposed' &&
      !ownAccepted.value &&
      chat.conversation.value?.listingStatus === 'available',
  );
  const canCancel = computed(
    () => member.value && ['proposed', 'agreed'].includes(deal.value?.status ?? ''),
  );
  // The API accepts a new time or place only while the deal is open and nobody has confirmed it.
  const canReschedule = computed(
    () =>
      member.value &&
      ['proposed', 'agreed'].includes(deal.value?.status ?? '') &&
      !deal.value?.buyerConfirmed &&
      !deal.value?.sellerConfirmed,
  );
  const blocked = computed(() => busy.value || chat.sending.value || chat.mutating.value);
  watch(
    () => chat.conversation.value?.listingId,
    () => {
      const row = chat.conversation.value;
      if (row) {
        draft.price = String(row.price);
        draft.campus = row.campus;
      }
    },
    { immediate: true },
  );
  function startReschedule() {
    const current = deal.value;
    if (!current || !canReschedule.value) return;
    const at = new Date(current.meetingAt);
    const pad = (value: number) => String(value).padStart(2, '0');
    draft.price = String(current.price);
    draft.campus = current.campus;
    draft.meetingPoint = current.meetingPoint;
    draft.date = [at.getFullYear(), pad(at.getMonth() + 1), pad(at.getDate())].join('-');
    draft.time = [pad(at.getHours()), pad(at.getMinutes())].join(':');
    errors.value = {};
    actionError.value = null;
    rescheduling.value = true;
  }
  function cancelReschedule() {
    rescheduling.value = false;
    errors.value = {};
    actionError.value = null;
  }
  async function run(action: 'propose' | 'reschedule' | 'accept' | 'cancel') {
    if (disposed || blocked.value || !chat.conversation.value) return false;
    const allowed = {
      propose: canPropose.value,
      reschedule: canReschedule.value,
      accept: canAccept.value,
      cancel: canCancel.value,
    }[action];
    if (!allowed) return false;
    if (action === 'propose' || action === 'reschedule') {
      errors.value = validateDeal(draft, chat.conversation.value.campus);
      if (Object.keys(errors.value).length) return false;
    }
    busy.value = true;
    actionError.value = null;
    const id = chat.conversation.value.id;
    try {
      const row = await chat.mutate((signal) =>
        action === 'propose'
          ? dealService.propose(id, dealInput(draft), signal)
          : action === 'reschedule'
            ? dealService.update(id, dealInput(draft), signal)
            : dealService[action](id, signal),
      );
      if (action === 'reschedule' && row && !disposed) rescheduling.value = false;
      return !!row && !disposed;
    } catch (cause) {
      if (!disposed) {
        actionError.value = cause instanceof ApiError ? cause.status : 0;
        if (![401, 403, 404].includes(actionError.value)) await chat.load(true);
      }
      return false;
    } finally {
      if (!disposed) busy.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    Object.assign(draft, { price: '', campus: '', meetingPoint: '', date: '', time: '' });
  });
  return {
    draft,
    errors,
    actionError,
    busy,
    blocked,
    deal,
    canPropose,
    canAccept,
    canCancel,
    canReschedule,
    rescheduling,
    ownAccepted,
    startReschedule,
    cancelReschedule,
    run,
  };
}
