import type {
  ApiCategory,
  ApiCondition,
  ApiHistoryItem,
  ApiListing,
  ApiSort,
  ApiStudentProfile,
  HistoryRow,
  Listing,
  RatingBreakdown,
  StudentProfile,
} from '@/types/marketplace';
import type { CatalogSort, Condition, ListingDetails } from '@/features/catalog/types';
export const categoryKeys = {
  Tecnología: 'technology',
  Libros: 'books',
  Ropa: 'clothing',
  Otros: 'other',
} as const;
export const productionCategories = ['technology', 'books', 'clothing', 'other'] as const;
export function apiCategory(key: string): ApiCategory {
  const entry = Object.entries(categoryKeys).find(([, value]) => value === key);
  if (!entry) throw new Error('Invalid category');
  return entry[0] as ApiCategory;
}
/** The API keeps condition names in Spanish; services and tutoring have none. */
export function apiCondition(key: Condition | ''): ApiCondition | '' {
  if (key === 'likeNew') return 'Como nuevo';
  if (key === 'new') return 'Nuevo';
  if (key === 'used') return 'Usado';
  return '';
}

function conditionKey(value: ApiCondition | null): Condition {
  if (value === 'Como nuevo') return 'likeNew';
  if (value === 'Nuevo') return 'new';
  return 'used';
}

export function apiSort(sort: CatalogSort = 'recent'): ApiSort {
  if (sort === 'priceLow') return 'price_asc';
  if (sort === 'priceHigh') return 'price_desc';
  return 'recent';
}

export function mapListing(
  row: ApiListing,
  apiBase = '',
  saved = false,
  mediaBase?: string,
): Listing {
  const photoUrl = (id: string, variant: 'full' | 'thumb') =>
    mediaBase
      ? `${mediaBase}/listing/${encodeURIComponent(id)}/${variant}`
      : `${apiBase}/api/images/${encodeURIComponent(id)}${variant === 'thumb' ? '?variant=thumb' : ''}`;
  const imageIds = row.image_ids?.length ? row.image_ids : [row.image_id];
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    sellerId: row.seller_id,
    imageId: row.image_id,
    gallery: imageIds.map((id) => ({
      id,
      src: photoUrl(id, 'full'),
      thumb: photoUrl(id, 'thumb'),
    })),
    category: categoryKeys[row.category],
    campus: row.campus,
    offerType: row.type ?? 'product',
    condition: conditionKey(row.condition),
    continuous: Boolean(row.continuous),
    price: Number(row.price),
    createdAt: Date.parse(row.created_at),
    seller: { name: row.seller_name ?? '', verified: false },
    image: {
      src: photoUrl(row.image_id, 'thumb'),
      alt: row.title,
      full: photoUrl(row.image_id, 'full'),
    },
    saved: row.is_favorite ?? saved,
    status: row.status,
    ...(row.under_review === undefined ? {} : { underReview: row.under_review }),
  };
}
export function mapStudent(row: ApiStudentProfile): StudentProfile {
  return {
    id: row.id,
    name: row.name,
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    salesCount: Number(row.sales_count ?? 0),
    completedDealsCount:
      row.completed_deals_count == null ? undefined : Number(row.completed_deals_count),
    activeListingsCount: Number(row.active_listings_count ?? 0),
    noShowDeclarations: Number(row.no_show_declarations ?? 0),
    ratingBreakdown: ratingBreakdown(row.rating_breakdown),
    blockedByMe: Boolean(row.blocked_by_me),
    reviews: row.reviews.map((review) => ({
      id: review.id,
      reviewerName: review.reviewer_name,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.created_at,
    })),
  };
}
function ratingBreakdown(raw: Record<string, number> = {}): RatingBreakdown {
  const breakdown: RatingBreakdown = {};
  for (const stars of [1, 2, 3, 4, 5]) breakdown[stars] = Number(raw[String(stars)] ?? 0);
  return breakdown;
}
export function mapHistory(row: ApiHistoryItem): HistoryRow {
  return {
    id: row.deal_id,
    conversationId: row.conversation_id,
    listingId: row.listing_id,
    title: row.title,
    price: Number(row.price),
    campus: row.campus,
    meetingAt: row.meeting_at,
    counterpartName: row.counterpart_name,
    reviewed: row.reviewed,
  };
}
export function listingDetails(listing: Listing, student?: StudentProfile | null): ListingDetails {
  const name = student?.name ?? listing.seller.name;
  return {
    seller: {
      name,
      firstName: name.split(' ')[0] ?? '',
      initials: name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join(''),
      rating: student?.rating ?? 0,
      deliveries: student?.salesCount ?? 0,
      activeListings: student?.activeListingsCount ?? 0,
    },
    paragraphs: listing.description.split(/\n+/),
    gallery: listing.gallery.length
      ? listing.gallery.map((photo) => ({ src: photo.src, thumb: photo.thumb, alt: listing.title }))
      : [listing.image],
    review: '',
  };
}
