import { shallowRef } from 'vue';
import { apiRequest, apiRequestPage, getApiBase } from './apiClient';
import { mapHistory, mapListing, mapStudent } from '@/mappers/marketplace';
import type {
  ApiCategory,
  ApiCondition,
  ApiConversation,
  ApiHistoryItem,
  ApiListing,
  ApiListingType,
  ApiSort,
  ApiStatusChange,
  ApiStudentProfile,
  ConversationTarget,
  ListingInput,
  ListingStatus,
} from '@/types/marketplace';
export const pendingConversation = shallowRef<ConversationTarget | null>(null);
export interface ListingQuery {
  q?: string;
  campus?: string;
  category?: ApiCategory | '';
  type?: ApiListingType | '';
  condition?: ApiCondition | '';
  min_price?: number | string;
  max_price?: number | string;
  sort?: ApiSort;
  limit?: number;
  offset?: number;
  seller_id?: string;
  status?: ListingStatus;
}
function queryString(query: ListingQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== '') params.set(key, String(value));
  return params.size ? '?' + params.toString() : '';
}
async function list(path: string, query: ListingQuery = {}, saved = false, signal?: AbortSignal) {
  const rows = await apiRequest<ApiListing[]>(path + queryString(query), { signal });
  const base = await getApiBase();
  return rows.map((row) => mapListing(row, base, saved));
}
async function listPage(
  path: string,
  query: ListingQuery = {},
  saved = false,
  signal?: AbortSignal,
) {
  const page = await apiRequestPage<ApiListing[]>(path + queryString(query), { signal });
  const base = await getApiBase();
  return { items: page.data.map((row) => mapListing(row, base, saved)), total: page.total };
}
const idPath = (id: string) => '/listings/' + encodeURIComponent(id);
export const marketplaceService = {
  listings: (query: ListingQuery) => list('/listings', query),
  favoritesPage: (query: ListingQuery = {}, signal?: AbortSignal) =>
    listPage('/me/favorites', query, true, signal),
  ownListingsPage: (query: ListingQuery = {}, signal?: AbortSignal) =>
    listPage('/me/listings', query, false, signal),
  /** One page of the catalog plus the total number of matches. */
  async listingsPage(query: ListingQuery, signal?: AbortSignal) {
    const page = await apiRequestPage<ApiListing[]>('/listings' + queryString(query), { signal });
    const base = await getApiBase();
    return { items: (page.data ?? []).map((row) => mapListing(row, base)), total: page.total };
  },
  async setStatus(id: string, status: ApiStatusChange) {
    return mapListing(
      await apiRequest<ApiListing>(idPath(id) + '/status', {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
      await getApiBase(),
    );
  },
  /** Completed agreements of the signed-in student, newest first. */
  async history(
    role: 'buying' | 'selling',
    page: { limit?: number; offset?: number } = {},
    signal?: AbortSignal,
  ) {
    const params = new URLSearchParams({ role });
    if (page.limit !== undefined) params.set('limit', String(page.limit));
    if (page.offset !== undefined) params.set('offset', String(page.offset));
    const rows = await apiRequest<ApiHistoryItem[]>('/me/history?' + params, { signal });
    return rows.map(mapHistory);
  },
  favorites: (query: ListingQuery = {}, signal?: AbortSignal) =>
    list('/me/favorites', query, true, signal),
  ownListings: (query: ListingQuery = {}, signal?: AbortSignal) =>
    list('/me/listings', query, false, signal),
  async listing(id: string, signal?: AbortSignal) {
    return mapListing(await apiRequest<ApiListing>(idPath(id), { signal }), await getApiBase());
  },
  async student(id: string, signal?: AbortSignal, page: { limit?: number; offset?: number } = {}) {
    return mapStudent(
      await apiRequest<ApiStudentProfile>(
        '/students/' + encodeURIComponent(id) + queryString(page),
        { signal, cache: 'no-store' },
      ),
    );
  },
  async setFavorite(id: string, saved: boolean) {
    await apiRequest('/me/favorites/' + encodeURIComponent(id), {
      method: saved ? 'PUT' : 'DELETE',
    });
  },
  async uploadImage(file: File) {
    const body = new FormData();
    body.append('file', file);
    const result = await apiRequest<{ id: string; url: string }>('/images', {
      method: 'POST',
      body,
    });
    if (!result.id) throw new Error('Invalid image response');
    return result.id;
  },
  async publish(input: ListingInput) {
    return mapListing(
      await apiRequest<ApiListing>('/listings', { method: 'POST', body: JSON.stringify(input) }),
      await getApiBase(),
    );
  },
  async update(id: string, input: ListingInput) {
    return mapListing(
      await apiRequest<ApiListing>(idPath(id), { method: 'PUT', body: JSON.stringify(input) }),
      await getApiBase(),
    );
  },
  async withdraw(id: string) {
    return mapListing(
      await apiRequest<ApiListing>(idPath(id), { method: 'DELETE' }),
      await getApiBase(),
    );
  },
  async report(id: string, reason: string, detail?: string) {
    return apiRequest<{ id: string; status: string }>(idPath(id) + '/reports', {
      method: 'POST',
      body: JSON.stringify({ reason, ...(detail?.trim() ? { detail: detail.trim() } : {}) }),
    });
  },
  async contact(id: string) {
    const row = await apiRequest<ApiConversation>(idPath(id) + '/contact', { method: 'POST' });
    pendingConversation.value = {
      id: row.id,
      listingId: row.listing_id,
      path: '/conversaciones/' + encodeURIComponent(row.id),
    };
    return pendingConversation.value;
  },
};
