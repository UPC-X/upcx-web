import { apiRequest } from './apiClient';

export interface SupportReceipt {
  id: string;
  subject: string;
  status: string;
}

export const supportService = {
  create(subject: string, body: string) {
    return apiRequest<SupportReceipt>('/support', {
      method: 'POST',
      body: JSON.stringify({ subject, body }),
    });
  },
};
