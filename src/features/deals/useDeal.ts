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
    busy = ref(false);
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
  async function run(action: 'propose' | 'accept' | 'cancel') {
    if (disposed || blocked.value || !chat.conversation.value) return false;
    if (
      !(action === 'propose'
        ? canPropose.value
        : action === 'accept'
          ? canAccept.value
          : canCancel.value)
    )
      return false;
    if (action === 'propose') {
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
          : dealService[action](id, signal),
      );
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
    ownAccepted,
    run,
  };
}
