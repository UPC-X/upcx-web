import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue';
import type { useConversation } from '@/features/chats/useConversation';
import { ApiError } from '@/services/apiClient';
import { paymentEvidenceService as service } from '@/services/paymentEvidenceService';
import type { EvidenceReservation, PaymentEvidence } from '@/types/paymentEvidence';
import {
  validateEvidence,
  decodeEvidence,
  InvalidEvidence,
  type EvidenceValidationError,
} from './validation';
export function usePaymentEvidences(
  chat: ReturnType<typeof useConversation>,
  enabled: Ref<boolean>,
) {
  const evidences = shallowRef<PaymentEvidence[]>([]),
    reservation = shallowRef<EvidenceReservation | null>(null);
  const loading = ref(false),
    uploading = ref(false),
    validating = ref(false),
    success = ref(false);
  const error = ref<number | null>(null),
    actionError = ref<number | null>(null);
  const validationError = ref<EvidenceValidationError | null>(null);
  const file = shallowRef<File | null>(null),
    preview = ref('');
  let controller: AbortController | undefined,
    generation = 0,
    selection = 0,
    disposed = false,
    settling = false;
  let pendingUrl = '';
  function clearSelection() {
    selection++;
    if (preview.value) URL.revokeObjectURL(preview.value);
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    pendingUrl = '';
    preview.value = '';
    file.value = null;
    validating.value = false;
  }
  const eligible = computed(() => {
    const row = chat.conversation.value;
    return (
      enabled.value &&
      row?.deal?.status === 'agreed' &&
      row.listingStatus === 'reserved' &&
      reservation.value?.status === 'reserved' &&
      reservation.value.reservedDealId === row.deal.id
    );
  });
  const busy = computed(
    () => uploading.value || validating.value || chat.mutating.value || chat.sending.value,
  );
  const canUpload = computed(
    () =>
      eligible.value &&
      !loading.value &&
      error.value === null &&
      chat.error.value === null &&
      !busy.value,
  );
  async function refresh() {
    const row = chat.conversation.value;
    if (disposed || !enabled.value || !row || !row.deal || uploading.value) return;
    controller?.abort();
    controller = new AbortController();
    const version = ++generation;
    loading.value = true;
    try {
      // Reading existing evidence does not depend on reservation availability.
      const rows = await service.list(row.id, controller.signal);
      if (disposed || version !== generation) return;
      evidences.value = rows;
      error.value = null;
      const nextReservation =
        row.deal.status === 'agreed' && row.listingStatus === 'reserved'
          ? await service.reservation(row.listingId, controller.signal)
          : null;
      if (!disposed && version === generation) reservation.value = nextReservation;
    } catch (cause) {
      if (!disposed && version === generation) {
        error.value = cause instanceof ApiError ? cause.status : 0;
        reservation.value = null;
        if ([401, 403, 404].includes(error.value)) evidences.value = [];
      }
    } finally {
      if (!disposed && version === generation) loading.value = false;
    }
  }
  async function select(candidate?: File) {
    if (busy.value) return;
    clearSelection();
    validationError.value = null;
    actionError.value = null;
    success.value = false;
    if (!candidate || !canUpload.value) return;
    const version = selection;
    validating.value = true;
    let url = '';
    try {
      await validateEvidence(candidate);
      if (disposed || version !== selection) return;
      url = URL.createObjectURL(candidate);
      pendingUrl = url;
      await decodeEvidence(url);
      if (disposed || version !== selection || !eligible.value) return;
      pendingUrl = '';
      preview.value = url;
      file.value = candidate;
      url = '';
    } catch (cause) {
      if (!disposed && version === selection)
        validationError.value = cause instanceof InvalidEvidence ? cause.reason : 'invalid';
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (pendingUrl === url) pendingUrl = '';
      if (!disposed && version === selection) validating.value = false;
    }
  }
  async function upload() {
    if (!canUpload.value || !file.value) return false;
    uploading.value = true;
    actionError.value = null;
    success.value = false;
    controller?.abort();
    generation++;
    loading.value = false;
    const selected = file.value;
    try {
      const receipt = await chat.perform(async (signal) => {
        const row = chat.conversation.value!;
        const current = await service.reservation(row.listingId, signal);
        if (
          row.deal?.status !== 'agreed' ||
          current.status !== 'reserved' ||
          current.reservedDealId !== row.deal.id
        )
          throw new ApiError('Reservation changed', 409);
        return service.upload(row.id, selected, signal);
      });
      if (disposed || !receipt) return false;
      evidences.value = [...evidences.value, receipt];
      clearSelection();
      success.value = true;
      return true;
    } catch (cause) {
      if (!disposed) actionError.value = cause instanceof ApiError ? cause.status : 0;
      return false;
    } finally {
      if (!disposed) {
        uploading.value = false;
        settling = true;
        try {
          await chat.load(true);
        } finally {
          settling = false;
        }
        await refresh();
      }
    }
  }
  watch(
    [chat.conversation, enabled],
    ([row, active]) => {
      if (!active || !row) {
        controller?.abort();
        generation++;
        evidences.value = [];
        reservation.value = null;
        clearSelection();
      } else if (row.deal) {
        if (!settling) void refresh();
      } else {
        controller?.abort();
        generation++;
        loading.value = false;
        evidences.value = [];
        reservation.value = null;
        clearSelection();
      }
    },
    { immediate: true },
  );
  watch(eligible, (value) => {
    if (!value) clearSelection();
  });
  onScopeDispose(() => {
    disposed = true;
    controller?.abort();
    generation++;
    clearSelection();
    evidences.value = [];
  });
  return {
    evidences,
    loading,
    uploading,
    validating,
    success,
    error,
    actionError,
    validationError,
    file,
    preview,
    busy,
    eligible,
    canUpload,
    refresh,
    select,
    upload,
    clearSelection,
  };
}
