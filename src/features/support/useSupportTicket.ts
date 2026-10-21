import { ref } from 'vue';
import { ApiError } from '@/services/apiClient';
import { supportService, type SupportReceipt } from '@/services/supportService';

export const TICKET_LIMITS = { subject: 100, body: 2000 };

export function validateTicket(subject: string, body: string) {
  const errors: { subject?: string; body?: string } = {};
  const trimmedSubject = subject.trim();
  const trimmedBody = body.trim();
  if (!trimmedSubject) errors.subject = 'support.errors.required';
  else if (subject.length > TICKET_LIMITS.subject)
    errors.subject = 'support.errors.ticketSubjectLength';
  else if (/[\r\n\x00-\x1f\x7f]/.test(subject)) errors.subject = 'support.errors.singleLine';
  if (!trimmedBody) errors.body = 'support.errors.required';
  else if (body.length > TICKET_LIMITS.body) errors.body = 'support.errors.descriptionLength';
  return { errors, subject: trimmedSubject, body: trimmedBody };
}

export function useSupportTicket() {
  const subject = ref('');
  const body = ref('');
  const errors = ref<{ subject?: string; body?: string }>({});
  const receipt = ref<SupportReceipt | null>(null);
  const submitting = ref(false);
  const failed = ref(false);

  async function submit() {
    if (submitting.value) return;
    const result = validateTicket(subject.value, body.value);
    errors.value = result.errors;
    failed.value = false;
    if (result.errors.subject || result.errors.body)
      return result.errors.subject ? 'subject' : 'body';
    submitting.value = true;
    try {
      receipt.value = await supportService.create(result.subject, result.body);
      return null;
    } catch (error) {
      failed.value = error instanceof ApiError;
      return 'status';
    } finally {
      submitting.value = false;
    }
  }

  return { subject, body, errors, receipt, submitting, failed, submit };
}
