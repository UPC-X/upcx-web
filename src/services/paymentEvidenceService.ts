import { apiRequest, apiImageRequest } from './apiClient';
import { mapPaymentEvidence } from '@/mappers/paymentEvidence';
import type { ApiPaymentEvidence, EvidenceUpload } from '@/types/paymentEvidence';
const path = (id: string) => '/conversations/' + encodeURIComponent(id) + '/payment-evidences';
const evidencePath = (id: string) => '/payment-evidences/' + encodeURIComponent(id);
async function answer(
  id: string,
  step: 'received' | 'disputed',
  body?: object,
  signal?: AbortSignal,
) {
  return mapPaymentEvidence(
    await apiRequest<ApiPaymentEvidence>(evidencePath(id) + '/' + step, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      signal,
      cache: 'no-store',
    }),
  );
}
export const paymentEvidenceService = {
  async list(id: string, signal?: AbortSignal) {
    return (await apiRequest<ApiPaymentEvidence[]>(path(id), { signal, cache: 'no-store' })).map(
      mapPaymentEvidence,
    );
  },
  /** Attaches a receipt to the named deal; with replacesId it corrects one the student attached before. */
  async upload(id: string, file: File, details: EvidenceUpload, signal?: AbortSignal) {
    const body = new FormData();
    body.append('dealId', details.dealId);
    for (const key of ['replacesId', 'method', 'amount', 'reference'] as const) {
      const value = details[key];
      if (value) body.append(key, value);
    }
    body.append('file', file);
    return mapPaymentEvidence(
      await apiRequest<ApiPaymentEvidence>(path(id), {
        method: 'POST',
        body,
        signal,
        cache: 'no-store',
      }),
    );
  },
  received: (id: string, signal?: AbortSignal) => answer(id, 'received', undefined, signal),
  disputed: (id: string, note: string, signal?: AbortSignal) =>
    answer(id, 'disputed', note ? { note } : {}, signal),
  image(id: string, signal?: AbortSignal) {
    // Always use the authenticated evidence endpoint, never a public image ID or an arbitrary metadata URL.
    return apiImageRequest(evidencePath(id) + '/image', signal);
  },
};
