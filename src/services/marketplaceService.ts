import { currentStudent, onSessionCleared } from './authService';
import type { Listing } from '@/types/marketplace';
import { shallowRef } from 'vue';
import { apiRequest, apiRequestPage, getApiBase, getMediaBase } from './apiClient';
import { notifyListingsChanged } from './listingChanges';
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
const knownListings = new Map<string, Listing>();
let listingGeneration = 0;
export function cachedListing(id: string) {
  return knownListings.get(id);
}
onSessionCleared(() => {
  knownListings.clear();
  listingGeneration++;
});
async function mapped(row: ApiListing, saved = false, generation?: number) {
  const listing = mapListing(row, await getApiBase(), saved, await getMediaBase());
  if (generation === listingGeneration && currentStudent.value) {
    if (knownListings.size >= 200) knownListings.delete(knownListings.keys().next().value!);
    knownListings.set(listing.id, listing);
  }
  return listing;
}
/** What the student just changed replaces the remembered copy and every remembered list. */
async function changed(request: Promise<ApiListing>) {
  const generation = listingGeneration;
  const listing = await mapped(await request, false, generation);
  notifyListingsChanged();
  return listing;
}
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
  const generation = listingGeneration;
  const rows = await apiRequest<ApiListing[]>(path + queryString(query), { signal });
  return Promise.all(rows.map((row) => mapped(row, saved, generation)));
}
async function listPage(
  path: string,
  query: ListingQuery = {},
  saved = false,
  signal?: AbortSignal,
) {
  const generation = listingGeneration;
  const page = await apiRequestPage<ApiListing[]>(path + queryString(query), { signal });
  return {
    items: await Promise.all(page.data.map((row) => mapped(row, saved, generation))),
    total: page.total,
  };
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
    const generation = listingGeneration;
    const page = await apiRequestPage<ApiListing[]>('/listings' + queryString(query), { signal });
    return {
      items: await Promise.all((page.data ?? []).map((row) => mapped(row, false, generation))),
      total: page.total,
    };
  },
  setStatus: (id: string, status: ApiStatusChange) =>
    changed(
      apiRequest<ApiListing>(idPath(id) + '/status', {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
    ),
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
    const generation = listingGeneration;
    return mapped(await apiRequest<ApiListing>(idPath(id), { signal }), false, generation);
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
    const known = knownListings.get(id);
    if (known) knownListings.set(id, { ...known, saved });
    notifyListingsChanged();
  },
  async uploadImage(file: File, thumb?: File) {
    const body = new FormData();
    body.append('file', file);
    if (thumb) body.append('thumb', thumb);
    const result = await apiRequest<{ id: string; url: string }>('/images', {
      method: 'POST',
      body,
    });
    if (!result.id) throw new Error('Invalid image response');
    return result.id;
  },
  publish: (input: ListingInput) =>
    changed(apiRequest<ApiListing>('/listings', { method: 'POST', body: JSON.stringify(input) })),
  update: (id: string, input: ListingInput) =>
    changed(apiRequest<ApiListing>(idPath(id), { method: 'PUT', body: JSON.stringify(input) })),
  withdraw: (id: string) => changed(apiRequest<ApiListing>(idPath(id), { method: 'DELETE' })),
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
