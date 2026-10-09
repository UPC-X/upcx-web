import type { Campus, CatalogListing } from '@/features/catalog/types';
export type ListingStatus = 'available' | 'reserved' | 'sold' | 'withdrawn';
export type ApiCategory = 'Tecnología' | 'Libros' | 'Ropa' | 'Otros';
export type ApiCondition = 'Nuevo' | 'Usado';
export interface ApiListing {
  id: string;
  seller_id: string;
  seller_name?: string;
  title: string;
  description: string;
  price: number;
  campus: Campus;
  category: ApiCategory;
  condition: ApiCondition;
  image_id: string;
  status: ListingStatus;
  created_at: string;
  reserved_deal_id: string | null;
}
export interface Listing extends CatalogListing {
  sellerId: string;
  description: string;
  imageId: string;
  status: ListingStatus;
}
export interface ListingInput {
  title: string;
  description: string;
  price: number;
  campus: Campus;
  category: ApiCategory;
  condition: ApiCondition;
  imageId: string;
}
export interface ApiStudentProfile {
  id: string;
  name: string;
  rating: number;
  review_count: number;
  reviews: {
    id: string;
    reviewer_name: string;
    rating: number;
    comment: string;
    created_at: string;
  }[];
}
export interface StudentProfile {
  id: string;
  name: string;
  rating: number;
  reviewCount: number;
  reviews: {
    id: string;
    reviewerName: string;
    rating: number;
    comment: string;
    createdAt: string;
  }[];
}
export interface ApiConversation {
  id: string;
  listing_id: string;
  buyer_id: string;
  created_at: string;
  last_activity_at: string;
}
export interface ConversationTarget {
  id: string;
  listingId: string;
  path: string;
}
