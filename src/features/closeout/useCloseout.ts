import { computed, onScopeDispose, reactive, ref, watch, type Ref } from 'vue';
import type { useConversation } from '@/features/chats/useConversation';
import { findDeal } from '@/types/chat';
import type { ReviewDraft, ReviewErrors } from '@/types/review';
import { ApiError } from '@/services/apiClient';
import { closeoutService } from '@/services/closeoutService';
import { validateReview } from './validation';
export function useCloseout(
  chat: ReturnType<typeof useConversation>,
  studentId: string,
  selectedId: Ref<string> = ref(''),
) {
  const draft = reactive<ReviewDraft>({ rating: null, comment: '' });
  const errors = ref<ReviewErrors>({}),
    actionError = ref<number | null>(null),
    actionCode = ref<string | null>(null),
    busy = ref(false),
    reviewSuccess = ref(false);
  let disposed = false;
  const current = computed(() => chat.conversation.value?.deal ?? null);
  // The page may name an earlier deal of the conversation, to review a past purchase.
  const deal = computed(
    () =>
      (selectedId.value ? findDeal(chat.conversation.value, selectedId.value) : null) ??
      current.value,
  );
  const previous = computed(
    () => !!deal.value && !!current.value && deal.value.id !== current.value.id,
  );
  const member = computed(
    () =>
      !!chat.conversation.value &&
      [chat.conversation.value.buyerId, chat.conversation.value.sellerId].includes(studentId),
  );
  const ownConfirmed = computed(() =>
    studentId === chat.conversation.value?.buyerId
      ? !!deal.value?.buyerConfirmed
      : !!deal.value?.sellerConfirmed,
  );
  const ownReview = computed(() => deal.value?.reviews.find((row) => row.reviewerId === studentId));
  // A single item is delivered by the deal holding its reservation; a continuous offer by any agreed deal.
  const canConfirm = computed(
    () =>
      member.value &&
      deal.value?.status === 'agreed' &&
      !ownConfirmed.value &&
      (!!chat.conversation.value?.continuous || deal.value.holdsReservation),
  );
  const canReview = computed(
    () => member.value && deal.value?.status === 'completed' && !ownReview.value,
  );
  const blocked = computed(
    () => busy.value || chat.mutating.value || chat.sending.value || chat.error.value !== null,
  );
  watch(selectedId, () => {
    draft.rating = null;
    draft.comment = '';
    errors.value = {};
    actionError.value = null;
    actionCode.value = null;
    reviewSuccess.value = false;
  });
  async function run(action: 'confirm' | 'review') {
    if (disposed || blocked.value || !(action === 'confirm' ? canConfirm.value : canReview.value))
      return false;
    if (action === 'review') {
      errors.value = validateReview(draft);
      if (Object.keys(errors.value).length) return false;
    }
    busy.value = true;
    actionError.value = null;
    actionCode.value = null;
    reviewSuccess.value = false;
    const id = chat.conversation.value!.id,
      dealId = deal.value!.id;
    try {
      const row = await chat.mutate((signal) =>
        action === 'confirm'
          ? closeoutService.confirm(id, dealId, signal)
          : closeoutService.review(
              id,
              { dealId, rating: draft.rating!, comment: draft.comment },
              signal,
            ),
      );
      if (!row || disposed) return false;
      if (action === 'review') {
        // A successful response must contain the review persisted by the server.
        if (!findDeal(row, dealId)?.reviews.some((review) => review.reviewerId === studentId)) {
          actionError.value = 0;
          return false;
        }
        reviewSuccess.value = true;
        draft.rating = null;
        draft.comment = '';
      }
      return true;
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
    draft.rating = null;
    draft.comment = '';
  });
  return {
    draft,
    errors,
    actionError,
    actionCode,
    busy,
    blocked,
    deal,
    previous,
    ownConfirmed,
    ownReview,
    canConfirm,
    canReview,
    reviewSuccess,
    run,
  };
}
