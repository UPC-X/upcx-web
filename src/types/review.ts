export interface ReviewInput {
  rating: number;
  comment: string;
}
export interface ApiReviewRecord extends ReviewInput {
  id: string;
  deal_id: string;
  reviewer_id: string;
  created_at: string;
}
export interface Review extends ReviewInput {
  id: string;
  dealId: string;
  reviewerId: string;
  createdAt: string;
}
export interface ReviewDraft {
  rating: number | null;
  comment: string;
}
export type ReviewErrors = Partial<Record<'rating' | 'comment', string>>;
