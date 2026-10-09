import { describe, expect, it } from 'vitest';
import { validateReview } from './validation';
describe('review contract validation', () => {
  it('requires an integer rating from 1 to 5 and a nonblank comment', () => {
    for (const rating of [null, 0, 6, 2.5, NaN])
      expect(validateReview({ rating, comment: 'Gracias' })).toEqual({ rating: 'ratingError' });
    for (const comment of ['', '  \n ', 'x'.repeat(1001)])
      expect(validateReview({ rating: 5, comment })).toEqual({ comment: 'commentError' });
  });
  it('allows exactly 1 and 1000 comment characters and rating boundaries', () => {
    expect(validateReview({ rating: 1, comment: 'x' })).toEqual({});
    expect(validateReview({ rating: 5, comment: 'x'.repeat(1000) })).toEqual({});
  });
});
