import type {
  ApiCategory,
  ApiListing,
  ApiStudentProfile,
  Listing,
  StudentProfile,
} from '@/types/marketplace';
import type { ListingDetails } from '@/features/catalog/types';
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
export function mapListing(row: ApiListing, apiBase = '', saved = false): Listing {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    sellerId: row.seller_id,
    imageId: row.image_id,
    category: categoryKeys[row.category],
    campus: row.campus,
    offerType: 'product',
    condition: row.condition === 'Nuevo' ? 'new' : 'used',
    price: Number(row.price),
    createdAt: Date.parse(row.created_at),
    seller: { name: row.seller_name ?? '', verified: false },
    image: { src: apiBase + '/api/images/' + encodeURIComponent(row.image_id), alt: row.title },
    saved,
    status: row.status,
  };
}
export function mapStudent(row: ApiStudentProfile): StudentProfile {
  return {
    id: row.id,
    name: row.name,
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    reviews: row.reviews.map((review) => ({
      id: review.id,
      reviewerName: review.reviewer_name,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.created_at,
    })),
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
      deliveries: 0,
      activeListings: 0,
    },
    paragraphs: listing.description.split(/\n+/),
    gallery: [listing.image],
    review: '',
  };
}
