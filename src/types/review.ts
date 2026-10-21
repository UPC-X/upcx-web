export interface ReviewInput {
  dealId: string;
  rating: number;
  comment: string;
}
export interface ApiReviewRecord {
  id: string;
  deal_id: string;
  reviewer_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}
export interface Review {
  id: string;
  dealId: string;
  reviewerId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}
export interface ReviewDraft {
  rating: number | null;
  comment: string;
}
export type ReviewErrors = Partial<Record<'rating' | 'comment', string>>;
