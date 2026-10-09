import { campuses, categories } from '@/features/catalog/types';
import type { DraftErrors, ListingDraft } from './types';
export function validateDraft(draft: ListingDraft, includePhotos = false): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = 'requiredTitle';
  if (!draft.description.trim()) errors.description = 'requiredDescription';
  const price = Number(draft.price);
  if (
    String(draft.price).trim() === '' ||
    !Number.isFinite(price) ||
    !Number.isSafeInteger(Math.round(price * 100)) ||
    price < 0 ||
    Math.abs(price * 100 - Math.round(price * 100)) > 0.00001
  )
    errors.price = 'invalidPrice';
  if (!campuses.some((campus) => campus === draft.campus)) errors.campus = 'requiredCampus';
  if (!categories.some((category) => category === draft.category))
    errors.category = 'requiredCategory';
  if (!['product', 'service', 'tutoring'].includes(draft.offerType))
    errors.offerType = 'requiredOffer';
  if (draft.offerType === 'product' && !['likeNew', 'new', 'used'].includes(draft.condition))
    errors.condition = 'requiredCondition';
  if (!['single', 'continuous'].includes(draft.availability))
    errors.availability = 'requiredAvailability';
  if (includePhotos && !draft.photos.length) errors.photos = 'requiredPhotos';
  return errors;
}
export const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
export async function validPhotoFile(file: File): Promise<boolean> {
  if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > MAX_PHOTO_SIZE)
    return false;
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  return file.type === 'image/png'
    ? [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
}
