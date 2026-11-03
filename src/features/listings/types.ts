import type { Campus, Category, Condition, OfferType } from '@/features/catalog/types';
export type Availability = 'single' | 'continuous';
export type OwnListingStatus = 'available' | 'reserved' | 'paused' | 'sold' | 'withdrawn';
export interface ListingPhoto {
  id: string;
  src: string;
  name: string;
  uploadState?: 'queued' | 'uploading' | 'uploaded' | 'error';
}
export interface ListingDraft {
  title: string;
  description: string;
  price: string | number;
  campus: Campus | '';
  category: Category | '';
  condition: Condition | '';
  offerType: OfferType;
  availability: Availability;
  photos: ListingPhoto[];
}
export type DraftErrors = Partial<Record<keyof ListingDraft, string>>;
export interface OwnListing {
  id: string;
  data: ListingDraft;
  status: OwnListingStatus;
  reservationId: string | null;
}
export interface MockConversation {
  id: string;
  listingId: string;
  name: string;
  initials: string;
}
