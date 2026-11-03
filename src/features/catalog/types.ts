import type { AppLocale } from '@/i18n';

export const categories = ['calculators', 'books', 'technology', 'food', 'tutoring'] as const;
export const campuses = ['Monterrico', 'San Miguel', 'San Isidro', 'Villa'] as const;
export type Category = (typeof categories)[number] | 'clothing' | 'other';
export type Campus = (typeof campuses)[number];
export type OfferType = 'product' | 'service' | 'tutoring';
export type Condition = 'likeNew' | 'new' | 'used';
export type CatalogSort = 'recent' | 'priceLow' | 'priceHigh';
export interface CatalogListing {
  id: string;
  title: string;
  category: Category;
  campus: Campus;
  offerType: OfferType;
  condition: Condition;
  price: number;
  createdAt: number;
  seller: { name: string; verified: boolean };
  image: { src: string; alt: string; full?: string; thumb?: string };
  saved: boolean;
  status?: 'available' | 'paused' | 'reserved' | 'sold' | 'withdrawn';
}
export interface CatalogFilters {
  campus: Campus | '';
  categories: Category[];
  offerType: OfferType | '';
  condition: Condition | '';
  minPrice: string | number;
  maxPrice: string | number;
  sort?: CatalogSort;
}
export interface ListingDetails {
  seller: {
    name: string;
    firstName: string;
    initials: string;
    rating: number;
    deliveries: number;
    activeListings: number;
  };
  paragraphs: string[];
  gallery: CatalogListing['image'][];
  review: string;
}
// The presentation layer only knows this contract, not fetch, auth, or mocks.
export interface CatalogSource {
  getListings(locale: AppLocale): Promise<CatalogListing[]>;
  setSaved(id: string, saved: boolean): Promise<void>;
}
export function emptyFilters(): CatalogFilters {
  return {
    campus: '',
    categories: [],
    offerType: '',
    condition: '',
    minPrice: '0',
    maxPrice: '',
    sort: 'recent',
  };
}
