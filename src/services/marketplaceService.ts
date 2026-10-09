import { shallowRef } from 'vue';
import { apiRequest, getApiBase } from './apiClient';
import { mapListing, mapStudent } from '@/mappers/marketplace';
import type {
  ApiCategory,
  ApiConversation,
  ApiListing,
  ApiStudentProfile,
  ConversationTarget,
  ListingInput,
} from '@/types/marketplace';
export const pendingConversation = shallowRef<ConversationTarget | null>(null);
export interface ListingQuery {
  q?: string;
  campus?: string;
  category?: ApiCategory | '';
  limit?: number;
  offset?: number;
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
const idPath = (id: string) => '/listings/' + encodeURIComponent(id);
export const marketplaceService = {
  listings: (query: ListingQuery) => list('/listings', query),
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
