import { describe, expect, it } from 'vitest';
import { validateReview } from './validation';
describe('review contract validation', () => {
  it('requires an integer rating from 1 to 5 and limits the comment to 1000 characters', () => {
    for (const rating of [null, 0, 6, 2.5, NaN])
      expect(validateReview({ rating, comment: 'Gracias' })).toEqual({ rating: 'ratingError' });
    expect(validateReview({ rating: 5, comment: 'x'.repeat(1001) })).toEqual({
      comment: 'commentError',
    });
  });
  it('accepts a star-only review, 1000 comment characters and rating boundaries', () => {
    for (const comment of ['', '  \n ']) expect(validateReview({ rating: 1, comment })).toEqual({});
    expect(validateReview({ rating: 5, comment: 'x'.repeat(1000) })).toEqual({});
    expect(validateReview({ rating: 5, comment: ' ' + 'x'.repeat(1000) + ' ' })).toEqual({});
  });
});
