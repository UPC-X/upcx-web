import { computed, onScopeDispose, reactive, ref, shallowRef, watch, type Ref } from 'vue';
import type { useConversation } from '@/features/chats/useConversation';
import { ApiError } from '@/services/apiClient';
import { paymentEvidenceService as service } from '@/services/paymentEvidenceService';
import { findDeal } from '@/types/chat';
import type {
  EvidenceDetailErrors,
  EvidenceDetailsDraft,
  PaymentEvidence,
} from '@/types/paymentEvidence';
import {
  validateEvidence,
  decodeEvidence,
  evidenceDetails,
  InvalidEvidence,
  validateEvidenceDetails,
  validateNote,
  type EvidenceValidationError,
} from './validation';
export function usePaymentEvidences(
  chat: ReturnType<typeof useConversation>,
  studentId: string,
  enabled: Ref<boolean>,
  selectedId: Ref<string> = ref(''),
) {
  const evidences = shallowRef<PaymentEvidence[]>([]);
  const loading = ref(false),
    uploading = ref(false),
    validating = ref(false),
    success = ref(false),
    answering = ref<string | null>(null);
  const error = ref<number | null>(null),
    actionError = ref<number | null>(null),
    actionCode = ref<string | null>(null);
  const validationError = ref<EvidenceValidationError | null>(null);
  const details = reactive<EvidenceDetailsDraft>({ method: '', amount: '', reference: '' });
  const detailErrors = ref<EvidenceDetailErrors>({});
  /** The own receipt that the next upload corrects, if any. */
  const replacing = ref<string | null>(null);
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
  function resetDetails() {
    Object.assign(details, { method: '', amount: '', reference: '' });
    detailErrors.value = {};
  }
  const current = computed(() => chat.conversation.value?.deal ?? null);
  // The page may name an earlier deal of the conversation, to read the receipts of a past purchase.
  const deal = computed(
    () =>
      (selectedId.value ? findDeal(chat.conversation.value, selectedId.value) : null) ??
      current.value,
  );
  const previous = computed(
    () => !!deal.value && !!current.value && deal.value.id !== current.value.id,
  );
  const shown = computed(() => evidences.value.filter((row) => row.dealId === deal.value?.id));
  // Receipts go to the latest deal while it is agreed and committed to its listing: reserved for it, or a continuous offer.
  const eligible = computed(() => {
    const row = chat.conversation.value,
      latest = current.value;
    return (
      enabled.value &&
      !!row &&
      latest?.status === 'agreed' &&
      deal.value?.id === latest.id &&
      (row.continuous || latest.holdsReservation)
    );
  });
  const busy = computed(
    () =>
      uploading.value ||
      validating.value ||
      answering.value !== null ||
      chat.mutating.value ||
      chat.sending.value,
  );
  // Reading the list again on each poll does not block a selection or an upload: they do not depend on it.
  const canUpload = computed(
    () => eligible.value && error.value === null && chat.error.value === null && !busy.value,
  );
  /** Only the other participant answers a receipt, once, and never one that was already corrected. */
  function canAnswer(row: PaymentEvidence) {
    return row.authorId !== studentId && row.status === 'sent' && !row.replacedBy;
  }
  /** The author corrects a receipt of the deal in progress until the other participant declares it received. */
  function canCorrect(row: PaymentEvidence) {
    return (
      eligible.value &&
      row.authorId === studentId &&
      row.dealId === current.value?.id &&
      row.status !== 'received' &&
      !row.replacedBy
    );
  }
  function fail(cause: unknown) {
    actionError.value = cause instanceof ApiError ? cause.status : 0;
    actionCode.value = cause instanceof ApiError ? (cause.code ?? null) : null;
  }
  async function refresh() {
    const row = chat.conversation.value;
    if (disposed || !enabled.value || !row || !row.deal || uploading.value) return;
    controller?.abort();
    controller = new AbortController();
    const version = ++generation;
    loading.value = true;
    try {
      const rows = await service.list(row.id, controller.signal);
      if (disposed || version !== generation) return;
      evidences.value = rows;
      error.value = null;
    } catch (cause) {
      if (!disposed && version === generation) {
        error.value = cause instanceof ApiError ? cause.status : 0;
        if ([401, 403, 404].includes(error.value)) evidences.value = [];
      }
    } finally {
      if (!disposed && version === generation) loading.value = false;
    }
  }
  // After a step, read the conversation and the receipts again before polling resumes.
  async function settle() {
    settling = true;
    try {
      await chat.load(true);
    } finally {
      settling = false;
    }
    await refresh();
  }
  function stopReading() {
    controller?.abort();
    generation++;
    loading.value = false;
  }
  async function select(candidate?: File) {
    if (busy.value) return;
    clearSelection();
    validationError.value = null;
    actionError.value = null;
    actionCode.value = null;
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
    detailErrors.value = validateEvidenceDetails(details);
    if (Object.keys(detailErrors.value).length) return false;
    uploading.value = true;
    actionError.value = null;
    actionCode.value = null;
    success.value = false;
    stopReading();
    const selected = file.value,
      conversationId = chat.conversation.value!.id,
      dealId = current.value!.id,
      replacesId = replacing.value;
    const declared = evidenceDetails(details);
    try {
      // The upload names its deal, so the API rejects it if that deal is no longer agreed or lost the reservation.
      const receipt = await chat.perform((signal) =>
        service.upload(
          conversationId,
          selected,
          { dealId, ...(replacesId ? { replacesId } : {}), ...declared },
          signal,
        ),
      );
      if (disposed || !receipt) return false;
      evidences.value = [
        ...evidences.value.map((row) =>
          row.id === receipt.replacesId ? { ...row, replacedBy: receipt.id } : row,
        ),
        receipt,
      ];
      clearSelection();
      resetDetails();
      replacing.value = null;
      success.value = true;
      return true;
    } catch (cause) {
      if (!disposed) fail(cause);
      return false;
    } finally {
      if (!disposed) {
        uploading.value = false;
        await settle();
      }
    }
  }
  /** The other participant declares the payment received, or disputes the receipt with an optional note. */
  async function answer(row: PaymentEvidence, received: boolean, note = '') {
    if (busy.value || !canAnswer(row)) return false;
    if (!received) {
      detailErrors.value = validateNote(note);
      if (detailErrors.value.note) return false;
    }
    answering.value = row.id;
    actionError.value = null;
    actionCode.value = null;
    success.value = false;
    stopReading();
    try {
      const answered = await chat.perform((signal) =>
        received ? service.received(row.id, signal) : service.disputed(row.id, note.trim(), signal),
      );
      if (disposed || !answered) return false;
      evidences.value = evidences.value.map((item) => (item.id === answered.id ? answered : item));
      return true;
    } catch (cause) {
      if (!disposed) fail(cause);
      return false;
    } finally {
      if (!disposed) {
        answering.value = null;
        await settle();
      }
    }
  }
  function startCorrection(row: PaymentEvidence) {
    if (busy.value || !canCorrect(row)) return;
    replacing.value = row.id;
    success.value = false;
    actionError.value = null;
    actionCode.value = null;
    // Start from what the receipt declared, so only the wrong part needs changing.
    details.method = row.method ?? '';
    details.amount = row.amount == null ? '' : String(row.amount);
    details.reference = row.reference ?? '';
    detailErrors.value = {};
  }
  function stopCorrection() {
    replacing.value = null;
    resetDetails();
  }
  watch(
    [chat.conversation, enabled],
    ([row, active]) => {
      if (!active || !row) {
        stopReading();
        evidences.value = [];
        clearSelection();
      } else if (row.deal) {
        if (!settling) void refresh();
      } else {
        stopReading();
        evidences.value = [];
        clearSelection();
      }
    },
    { immediate: true },
  );
  watch(eligible, (value) => {
    if (!value) {
      clearSelection();
      replacing.value = null;
    }
  });
  watch(selectedId, () => {
    clearSelection();
    replacing.value = null;
    success.value = false;
    actionError.value = null;
    actionCode.value = null;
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
    shown,
    deal,
    previous,
    loading,
    uploading,
    validating,
    answering,
    success,
    error,
    actionError,
    actionCode,
    validationError,
    details,
    detailErrors,
    replacing,
    file,
    preview,
    busy,
    eligible,
    canUpload,
    canAnswer,
    canCorrect,
    refresh,
    select,
    upload,
    answer,
    startCorrection,
    stopCorrection,
    clearSelection,
  };
}
