import { ref, shallowRef } from 'vue';
import { onSessionCleared } from '@/services/authService';
import { marketplaceService, pendingConversation } from '@/services/marketplaceService';
import { apiCategory, productionCategories } from '@/mappers/marketplace';
import { campuses } from '@/features/catalog/types';
import type { ListingDraft, DraftErrors } from './types';
import type { Listing, ListingInput } from '@/types/marketplace';
export const newDraft = (): ListingDraft => ({
  title: '',
  description: '',
  price: '',
  campus: '',
  category: '',
  condition: '',
  offerType: 'product',
  availability: 'single',
  photos: [],
});
export const publicationDraft = ref<ListingDraft>(newDraft());
export const publicationStep = ref<1 | 2>(1);
export const publicationFile = shallowRef<File | null>(null);
export const publicationImageId = ref('');
export const editingListingId = ref('');
export const publishing = ref(false);
export function resetPublication() {
  publicationDraft.value = newDraft();
  publicationStep.value = 1;
  publicationFile.value = null;
  publicationImageId.value = '';
  editingListingId.value = '';
}
onSessionCleared(() => {
  resetPublication();
  pendingConversation.value = null;
});
export function beginEdit(listing: Listing) {
  resetPublication();
  editingListingId.value = listing.id;
  publicationImageId.value = listing.imageId;
  publicationDraft.value = {
    title: listing.title,
    description: listing.description,
    price: listing.price,
    campus: listing.campus,
    category: listing.category,
    condition: listing.condition,
    offerType: 'product',
    availability: 'single',
    photos: [{ id: listing.imageId, src: listing.image.src, name: listing.title }],
  };
}
export function selectPublicationFile(file: File) {
  publicationFile.value = file;
  publicationImageId.value = '';
}
export function validatePublication(
  draft = publicationDraft.value,
  includeImage = false,
): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim() || draft.title.trim().length > 100) errors.title = 'requiredTitle';
  if (!draft.description.trim() || draft.description.trim().length > 2000)
    errors.description = 'requiredDescription';
  const price = Number(draft.price);
  if (
    !Number.isFinite(price) ||
    price < 0.01 ||
    price > 99999999.99 ||
    Math.abs(price * 100 - Math.round(price * 100)) > 0.00001
  )
    errors.price = 'invalidPrice';
  if (!campuses.includes(draft.campus as (typeof campuses)[number]))
    errors.campus = 'requiredCampus';
  if (!productionCategories.includes(draft.category as (typeof productionCategories)[number]))
    errors.category = 'requiredCategory';
  if (draft.condition !== 'new' && draft.condition !== 'used')
    errors.condition = 'requiredCondition';
  if (
    includeImage &&
    (draft.photos.length !== 1 || (!publicationFile.value && !publicationImageId.value))
  )
    errors.photos = 'requiredPhotos';
  return errors;
}
export async function confirmPublication() {
  if (publishing.value) return null;
  if (Object.keys(validatePublication(undefined, true)).length) throw new Error('Invalid draft');
  publishing.value = true;
  const draft = publicationDraft.value;
  const editId = editingListingId.value;
  const input: Omit<ListingInput, 'imageId'> = {
    title: draft.title.trim(),
    description: draft.description.trim(),
    price: Number(draft.price),
    campus: draft.campus as ListingInput['campus'],
    category: apiCategory(draft.category),
    condition: draft.condition === 'new' ? 'Nuevo' : 'Usado',
  };
  try {
    if (!publicationImageId.value && publicationFile.value)
      publicationImageId.value = await marketplaceService.uploadImage(publicationFile.value);
    const payload = { ...input, imageId: publicationImageId.value };
    const listing = editId
      ? await marketplaceService.update(editId, payload)
      : await marketplaceService.publish(payload);
    resetPublication();
    return listing;
  } finally {
    publishing.value = false;
  }
}
