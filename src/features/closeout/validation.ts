import type { ReviewDraft, ReviewErrors } from '@/types/review';
export const REVIEW_COMMENT_LIMIT = 1000;
export function validateReview(draft: ReviewDraft): ReviewErrors {
  const errors: ReviewErrors = {};
  if (!Number.isInteger(draft.rating) || !draft.rating || draft.rating < 1 || draft.rating > 5)
    errors.rating = 'ratingError';
  // The comment is optional; only its length is limited.
  if (draft.comment.trim().length > REVIEW_COMMENT_LIMIT) errors.comment = 'commentError';
  return errors;
}
