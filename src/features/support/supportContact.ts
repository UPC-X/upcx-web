import { SUPPORT_EMAIL } from '@/i18n/helpTermsMessages';

export interface SupportDraft {
  name: string;
  email: string;
  subject: string;
  description: string;
}
export type SupportField = keyof SupportDraft;
export const SUPPORT_LIMITS = { name: 80, email: 254, subject: 120, description: 2000 };
export function validateSupportDraft(draft: SupportDraft): Partial<Record<SupportField, string>> {
  const errors: Partial<Record<SupportField, string>> = {};
  for (const field of ['name', 'email', 'subject', 'description'] as const) {
    const value = draft[field].trim();
    if (field !== 'name' && !value) errors[field] = 'support.errors.required';
    else if (draft[field].length > SUPPORT_LIMITS[field])
      errors[field] = 'support.errors.' + field + 'Length';
    else if (field !== 'description' && /[\r\n\x00-\x1f\x7f]/.test(draft[field]))
      errors[field] = 'support.errors.singleLine';
  }
  const email = draft.email.trim();
  if (!errors.email && (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.includes('..')))
    errors.email = 'support.errors.emailFormat';
  return errors;
}
export interface SupportMailLabels {
  to: string;
  subject: string;
  name: string;
  replyEmail: string;
  description: string;
}
export function buildSupportMail(draft: SupportDraft, labels: SupportMailLabels) {
  const subject = '[UPC-X] ' + draft.subject.trim();
  const body = [
    ...(draft.name.trim() ? [labels.name + ': ' + draft.name.trim()] : []),
    labels.replyEmail + ': ' + draft.email.trim(),
    '',
    labels.description + ':',
    draft.description.trim(),
  ].join('\r\n');
  return {
    subject,
    body,
    url:
      'mailto:' +
      SUPPORT_EMAIL +
      '?subject=' +
      encodeURIComponent(subject) +
      '&body=' +
      encodeURIComponent(body),
    text:
      labels.to +
      ': ' +
      SUPPORT_EMAIL +
      '\r\n' +
      labels.subject +
      ': ' +
      subject +
      '\r\n\r\n' +
      body,
  };
}
