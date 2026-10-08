import { computed, onScopeDispose, reactive, ref } from 'vue';
import type { useConversation } from '@/features/chats/useConversation';
import type { ReviewDraft, ReviewErrors } from '@/types/review';
import { ApiError } from '@/services/apiClient';
import { closeoutService } from '@/services/closeoutService';
import { validateReview } from './validation';
export function useCloseout(chat: ReturnType<typeof useConversation>, studentId: string) {
  const draft = reactive<ReviewDraft>({ rating: null, comment: '' });
  const errors = ref<ReviewErrors>({}),
    actionError = ref<number | null>(null),
    busy = ref(false),
    reviewSuccess = ref(false);
  let disposed = false;
  const deal = computed(() => chat.conversation.value?.deal ?? null);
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
  const ownReview = computed(() =>
    chat.conversation.value?.reviews.find(
      (row) => row.reviewerId === studentId && row.dealId === deal.value?.id,
    ),
  );
  const canConfirm = computed(
    () =>
      member.value &&
      deal.value?.status === 'agreed' &&
      !ownConfirmed.value &&
      chat.conversation.value?.listingStatus === 'reserved',
  );
  const canReview = computed(
    () => member.value && deal.value?.status === 'completed' && !ownReview.value,
  );
  const blocked = computed(
    () => busy.value || chat.mutating.value || chat.sending.value || chat.error.value !== null,
  );
  async function run(action: 'confirm' | 'review') {
    if (disposed || blocked.value || !(action === 'confirm' ? canConfirm.value : canReview.value))
      return false;
    if (action === 'review') {
      errors.value = validateReview(draft);
      if (Object.keys(errors.value).length) return false;
    }
    busy.value = true;
    actionError.value = null;
    reviewSuccess.value = false;
    const id = chat.conversation.value!.id;
    try {
      const row = await chat.mutate((signal) =>
        action === 'confirm'
          ? closeoutService.confirm(id, signal)
          : closeoutService.review(
              id,
              { rating: draft.rating!, comment: draft.comment.trim() },
              signal,
            ),
      );
      if (!row || disposed) return false;
      if (action === 'review') {
        // A successful response must contain the review persisted by the server.
        if (
          !row.reviews.some(
            (review) => review.reviewerId === studentId && review.dealId === row.deal?.id,
          )
        ) {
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
    busy,
    blocked,
    deal,
    ownConfirmed,
    ownReview,
    canConfirm,
    canReview,
    reviewSuccess,
    run,
  };
}
