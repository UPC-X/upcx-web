import { campuses } from '@/features/catalog/types';
import type { Campus } from '@/features/catalog/types';
import type { DealDraft, DealErrors, DealInput } from '@/types/deal';
export const CANCEL_REASON_LIMIT = 300;
export function meetingDate(draft: DealDraft) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || !/^\d{2}:\d{2}$/.test(draft.time)) return null;
  const date = new Date(draft.date + 'T' + draft.time);
  const [year, month, day] = draft.date.split('-').map(Number);
  const [hour, minute] = draft.time.split(':').map(Number);
  return Number.isFinite(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() + 1 === month &&
    date.getDate() === day &&
    date.getHours() === hour &&
    date.getMinutes() === minute
    ? date
    : null;
}
export function validateDeal(draft: DealDraft, campus: Campus, now = Date.now()): DealErrors {
  const errors: DealErrors = {};
  const text = draft.price.trim().replace(',', '.');
  const price = Number(text);
  // A price of 0 is valid: students may also give things away.
  if (!/^\d+(?:\.\d{1,2})?$/.test(text) || !Number.isFinite(price) || price > 99999999.99)
    errors.price = 'priceError';
  if (!campuses.includes(draft.campus as Campus)) errors.campus = 'campusError';
  else if (draft.campus !== campus) errors.campus = 'campusMismatch';
  if (draft.withMeeting) {
    if (!draft.meetingPoint.trim() || draft.meetingPoint.trim().length > 200)
      errors.meetingPoint = 'pointError';
    const at = meetingDate(draft);
    if (!at || at.getTime() <= now) errors.meetingAt = 'futureError';
  }
  return errors;
}
export function validateCancellation(reason: string): DealErrors {
  return reason.trim().length > CANCEL_REASON_LIMIT ? { reason: 'reasonError' } : {};
}
export function dealInput(draft: DealDraft): DealInput {
  const input: DealInput = {
    price: Number(draft.price.trim().replace(',', '.')),
    campus: draft.campus as Campus,
  };
  // Without a meeting the terms leave place and time out, which also clears them on a change.
  if (draft.withMeeting) {
    input.meetingPoint = draft.meetingPoint.trim();
    input.meetingAt = meetingDate(draft)!.toISOString();
  }
  return input;
}
