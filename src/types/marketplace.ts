import type { Campus, CatalogListing } from '@/features/catalog/types';

export type ListingStatus = 'available' | 'paused' | 'reserved' | 'sold' | 'withdrawn';
export type ApiCategory = 'Tecnología' | 'Libros' | 'Ropa' | 'Otros';
export type ApiCondition = 'Nuevo' | 'Como nuevo' | 'Usado';
export type ApiListingType = 'product' | 'service' | 'tutoring';
export type ApiSort = 'recent' | 'price_asc' | 'price_desc';
export type ApiStatusChange = 'available' | 'paused' | 'sold';

export interface ApiListing {
  id: string;
  seller_id: string;
  seller_name?: string;
  title: string;
  description: string;
  price: number;
  campus: Campus;
  category: ApiCategory;
  condition: ApiCondition | null;
  type: ApiListingType;
  continuous: boolean;
  image_id: string;
  image_ids?: string[];
  status: ListingStatus;
  created_at: string;
  reserved_deal_id: string | null;
  is_favorite?: boolean;
  under_review?: boolean;
}

export interface Listing extends CatalogListing {
  sellerId: string;
  description: string;
  imageId: string;
  gallery: { id: string; src: string; thumb?: string }[];
  continuous: boolean;
  status: ListingStatus;
  underReview?: boolean;
}

export interface ListingInput {
  title: string;
  description: string;
  price: number;
  campus: Campus;
  category: ApiCategory;
  condition: ApiCondition | null;
  type: ApiListingType;
  continuous: boolean;
  imageIds: string[];
}

export interface ApiHistoryItem {
  deal_id: string;
  conversation_id: string;
  listing_id: string;
  title: string;
  price: number;
  campus: Campus;
  meeting_at: string;
  counterpart_name: string;
  reviewed: boolean;
}

export interface HistoryRow {
  id: string;
  conversationId: string;
  listingId: string;
  title: string;
  price: number;
  campus: Campus;
  meetingAt: string;
  counterpartName: string;
  reviewed: boolean;
}

export interface ApiStudentProfile {
  id: string;
  name: string;
  campus?: Campus | null;
  career?: string | null;
  cycle?: string | null;
  rating: number;
  review_count: number;
  sales_count?: number;
  completed_deals_count?: number;
  active_listings_count?: number;
  no_show_declarations?: number;
  rating_breakdown?: Record<string, number>;
  blocked_by_me?: boolean;
  reviews: {
    id: string;
    reviewer_name: string;
    rating: number;
    comment: string | null;
    created_at: string;
  }[];
}

export type RatingBreakdown = Record<number, number>;

export interface StudentProfile {
  id: string;
  name: string;
  rating: number;
  reviewCount: number;
  salesCount: number;
  completedDealsCount?: number;
  activeListingsCount?: number;
  /** Deals a counterpart closed declaring that this student did not come; a declaration, not a sanction. */
  noShowDeclarations: number;
  ratingBreakdown: RatingBreakdown;
  blockedByMe: boolean;
  reviews: {
    id: string;
    reviewerName: string;
    rating: number;
    comment: string | null;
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
