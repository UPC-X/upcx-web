import { apiRequest, apiImageRequest } from './apiClient';
import { mapPaymentEvidence } from '@/mappers/paymentEvidence';
import type { ApiPaymentEvidence, EvidenceReservation } from '@/types/paymentEvidence';
import type { ApiListing } from '@/types/marketplace';
const path = (id: string) => '/conversations/' + encodeURIComponent(id) + '/payment-evidences';
export const paymentEvidenceService = {
  async list(id: string, signal?: AbortSignal) {
    return (await apiRequest<ApiPaymentEvidence[]>(path(id), { signal, cache: 'no-store' })).map(
      mapPaymentEvidence,
    );
  },
  async upload(id: string, file: File, signal?: AbortSignal) {
    const body = new FormData();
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
  image(id: string, signal?: AbortSignal) {
    // Always use the authenticated evidence endpoint, never a public image ID or an arbitrary metadata URL.
    return apiImageRequest('/payment-evidences/' + encodeURIComponent(id) + '/image', signal);
  },
  async reservation(listingId: string, signal?: AbortSignal): Promise<EvidenceReservation> {
    const listing = await apiRequest<ApiListing>('/listings/' + encodeURIComponent(listingId), {
      signal,
      cache: 'no-store',
    });
    return { status: listing.status, reservedDealId: listing.reserved_deal_id };
  },
};
