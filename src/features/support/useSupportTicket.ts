import { ref } from 'vue';
import { ApiError } from '@/services/apiClient';
import { supportService, type SupportReceipt } from '@/services/supportService';
import { currentStudent } from '@/services/authService';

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
  const email = ref('');
  const subject = ref('');
  const body = ref('');
  const errors = ref<{ email?: string; subject?: string; body?: string }>({});
  const receipt = ref<SupportReceipt | null>(null);
  const submitting = ref(false);
  const failed = ref(false);
  const retryAt = ref(0);
  const requestId = ref('');

  async function submit() {
    if (submitting.value || Date.now() < retryAt.value) return 'status';
    const result = validateTicket(subject.value, body.value);
    errors.value = result.errors;
    failed.value = false;
    requestId.value = '';
    if (!currentStudent.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
      errors.value.email = 'support.errors.emailFormat';
    else if (!currentStudent.value && email.value.trim().length > 254)
      errors.value.email = 'support.errors.emailLength';
    if (errors.value.email) return 'email';
    if (result.errors.subject || result.errors.body)
      return result.errors.subject ? 'subject' : 'body';
    submitting.value = true;
    try {
      receipt.value = currentStudent.value
        ? await supportService.create(result.subject, result.body)
        : await supportService.createGuest(email.value.trim(), result.subject, result.body);
      return null;
    } catch (error) {
      failed.value = true;
      if (error instanceof ApiError) {
        retryAt.value = Date.now() + (error.retryAfterSeconds ?? 0) * 1000;
        requestId.value = error.requestId ?? '';
      }
      return 'status';
    } finally {
      submitting.value = false;
    }
  }

  return { email, subject, body, errors, receipt, submitting, failed, retryAt, requestId, submit };
}
