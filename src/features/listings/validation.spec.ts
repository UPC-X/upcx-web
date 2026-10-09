import { describe, expect, it } from 'vitest';
import { exampleSellerDraft } from '@/mocks/sellerSession';
import { validateDraft, validPhotoFile, MAX_PHOTO_SIZE } from './validation';
describe('seller validation', () => {
  it('requires real field values and nonnegative prices with cent precision', () => {
    const draft = exampleSellerDraft();
    expect(validateDraft(draft, true)).toEqual({});
    for (const price of ['', -10, 1.001, Infinity, NaN]) {
      draft.price = price;
      expect(validateDraft(draft).price).toBe('invalidPrice');
    }
    draft.price = 0;
    expect(validateDraft(draft).price).toBeUndefined();
    draft.title = ' ';
    draft.description = '';
    draft.campus = '';
    draft.category = '';
    draft.condition = '';
    expect(Object.keys(validateDraft(draft))).toEqual([
      'title',
      'description',
      'campus',
      'category',
      'condition',
    ]);
  });
  it('requires photos at review but not during the information step, and excludes non-product condition', () => {
    const draft = exampleSellerDraft();
    draft.photos = [];
    draft.offerType = 'tutoring';
    draft.condition = '';
    draft.availability = 'continuous';
    expect(validateDraft(draft)).toEqual({});
    expect(validateDraft(draft, true)).toEqual({ photos: 'requiredPhotos' });
  });
  it('checks file size, MIME and signature, not only its extension', async () => {
    function file(type: string, bytes: number[], size = bytes.length) {
      return {
        type,
        size,
        slice: () => ({ arrayBuffer: async () => Uint8Array.from(bytes).buffer }),
      } as File;
    }
    expect(await validPhotoFile(file('image/png', [137, 80, 78, 71, 13, 10, 26, 10]))).toBe(true);
    expect(await validPhotoFile(file('image/jpeg', [255, 216, 255]))).toBe(true);
    expect(await validPhotoFile(file('image/png', [1, 2, 3]))).toBe(false);
    expect(await validPhotoFile(file('image/svg+xml', [1, 2, 3]))).toBe(false);
    expect(await validPhotoFile(file('image/jpeg', [255, 216, 255], MAX_PHOTO_SIZE + 1))).toBe(
      false,
    );
    expect(await validPhotoFile(file('image/jpeg', [], 0))).toBe(false);
  });
});
