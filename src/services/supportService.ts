import { apiRequest, apiRequestPage } from './apiClient';

export interface SupportReceipt {
  id: string;
  status: string;
}

export interface SupportTicket extends SupportReceipt {
  subject: string;
  body: string;
  created_at: string;
}

function confirmedReceipt(receipt: SupportReceipt | undefined): SupportReceipt {
  if (!receipt?.id || receipt.status !== 'open') throw new Error('Invalid support receipt');
  return receipt;
}

export const supportService = {
  create(subject: string, body: string) {
    return apiRequest<SupportReceipt>('/support', {
      method: 'POST',
      body: JSON.stringify({ subject, body }),
    }).then(confirmedReceipt);
  },
  createGuest(email: string, subject: string, body: string) {
    return apiRequest<SupportReceipt>('/support/guest', {
      method: 'POST',
      credentials: 'omit',
      body: JSON.stringify({ email, subject, body }),
    }).then(confirmedReceipt);
  },
  list(offset = 0, signal?: AbortSignal) {
    return apiRequestPage<SupportTicket[]>(`/me/support?limit=20&offset=${offset}`, {
      signal,
      cache: 'no-store',
    });
  },
};
