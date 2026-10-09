import type { ReviewDraft, ReviewErrors } from '@/types/review';
export const REVIEW_COMMENT_LIMIT = 1000;
export function validateReview(draft: ReviewDraft): ReviewErrors {
  const errors: ReviewErrors = {};
  if (!Number.isInteger(draft.rating) || !draft.rating || draft.rating < 1 || draft.rating > 5)
    errors.rating = 'ratingError';
  if (!draft.comment.trim() || draft.comment.length > REVIEW_COMMENT_LIMIT)
    errors.comment = 'commentError';
  return errors;
}
