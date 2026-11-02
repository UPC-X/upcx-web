import { apiRequest, apiRequestPage } from './apiClient';

export const PERSON_REPORT_REASONS = [
  'harassment',
  'threats',
  'fraud',
  'spam',
  'inappropriate',
  'other',
] as const;
export type PersonReportReason = (typeof PERSON_REPORT_REASONS)[number];
export interface PersonReportInput {
  reason: PersonReportReason;
  detail?: string;
  conversationId?: string;
  messageId?: string;
}
export interface BlockedStudent {
  id: string;
  name: string;
  blockedAt: string;
}
interface ApiStudentBlock {
  student_id: string;
  name: string;
  created_at: string;
}
const path = (id: string) => '/students/' + encodeURIComponent(id);

export const safetyService = {
  async block(id: string) {
    await apiRequest(path(id) + '/block', { method: 'POST' });
  },
  async unblock(id: string) {
    await apiRequest(path(id) + '/block', { method: 'DELETE' });
  },
  async blocks(limit: number, offset: number, signal?: AbortSignal) {
    const page = await apiRequestPage<ApiStudentBlock[]>(
      `/me/blocks?limit=${limit}&offset=${offset}`,
      { signal, cache: 'no-store' },
    );
    return {
      items: page.data.map((row): BlockedStudent => ({
        id: row.student_id,
        name: row.name,
        blockedAt: row.created_at,
      })),
      total: page.total,
    };
  },
  async report(id: string, input: PersonReportInput) {
    const receipt = await apiRequest<{ id: string }>(path(id) + '/reports', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!receipt?.id) throw new Error('Invalid report receipt');
    return receipt;
  },
};
