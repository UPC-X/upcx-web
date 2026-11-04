import { onScopeDispose, ref } from 'vue';
import { apiErrorKey } from '@/i18n/apiErrorMessages';
import { ApiError } from '@/services/apiClient';
import { safetyService, type PersonReportReason } from '@/services/safetyService';

export const REPORT_DETAIL_LIMIT = 1000;
export interface SafetyTarget {
  student: { id: string; name: string };
  blocked: boolean;
  conversationId?: string;
  messageId?: string;
}
function errorKey(cause: unknown) {
  return apiErrorKey(cause instanceof ApiError ? cause.code : null, 'safety.error');
}
/** Reporting and blocking one person; both may be done in the same visit. */
export function useStudentSafety(
  target: () => SafetyTarget,
  onBlockChange: (blocked: boolean) => void,
) {
  const reason = ref<PersonReportReason>('harassment'),
    detail = ref(''),
    receipt = ref(''),
    reportError = ref(''),
    blockError = ref(''),
    blocked = ref(false),
    busy = ref(false);
  let disposed = false;
  function reset() {
    reason.value = 'harassment';
    detail.value = '';
    receipt.value = '';
    reportError.value = '';
    blockError.value = '';
    blocked.value = target().blocked;
  }
  async function report() {
    if (busy.value || receipt.value) return false;
    const { student, conversationId, messageId } = target();
    const explanation = detail.value.trim();
    busy.value = true;
    reportError.value = '';
    try {
      const result = await safetyService.report(student.id, {
        reason: reason.value,
        ...(explanation ? { detail: explanation } : {}),
        ...(conversationId ? { conversationId } : {}),
        ...(conversationId && messageId ? { messageId } : {}),
      });
      if (disposed) return false;
      receipt.value = result.id;
      return true;
    } catch (cause) {
      if (!disposed) reportError.value = errorKey(cause);
      return false;
    } finally {
      if (!disposed) busy.value = false;
    }
  }
  async function toggleBlock() {
    if (busy.value) return false;
    const next = !blocked.value;
    const { student } = target();
    busy.value = true;
    blockError.value = '';
    try {
      await (next ? safetyService.block(student.id) : safetyService.unblock(student.id));
      if (disposed) return false;
      blocked.value = next;
      onBlockChange(next);
      return true;
    } catch (cause) {
      if (!disposed) blockError.value = errorKey(cause);
      return false;
    } finally {
      if (!disposed) busy.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
  });
  return {
    reason,
    detail,
    receipt,
    reportError,
    blockError,
    blocked,
    busy,
    reset,
    report,
    toggleBlock,
  };
}
