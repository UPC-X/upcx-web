import type { ApiReviewRecord, Review } from '@/types/review';
export function mapReview(row: ApiReviewRecord): Review {
  return {
    id: row.id,
    dealId: row.deal_id,
    reviewerId: row.reviewer_id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.created_at,
  };
}
