import { prepareListingPhoto } from '@/services/imagePreparation';
import { ref } from 'vue';
import { onSessionCleared } from '@/services/authService';
import { marketplaceService, pendingConversation } from '@/services/marketplaceService';
import { apiCategory, apiCondition, productionCategories } from '@/mappers/marketplace';
import { campuses, type Condition } from '@/features/catalog/types';
import type { DraftErrors, ListingDraft, ListingPhoto } from './types';
import type { Listing, ListingInput } from '@/types/marketplace';

export const maxListingPhotos = 5;
const productConditions: Condition[] = ['likeNew', 'new', 'used'];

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
// Local files survive a failed upload, and uploaded ids survive a failed publication.
export const publicationFiles = new Map<string, File>();
export const editingListingId = ref('');
export const publishing = ref(false);
let epoch = 0;
let activeUploads = 0;
const uploads = new Map<string, Promise<void>>();
function revoke(src: string) {
  if (src.startsWith('blob:')) URL.revokeObjectURL(src);
}
function pumpUploads() {
  for (const photo of publicationDraft.value.photos) {
    if (activeUploads >= 2) return;
    if (photo.uploadState !== 'queued' || !publicationFiles.has(photo.id)) continue;
    const localId = photo.id;
    const file = publicationFiles.get(localId)!;
    const generation = epoch;
    photo.uploadState = 'uploading';
    activeUploads++;
    let task!: Promise<void>;
    task = (async () => {
      try {
        const { full, thumb } = await prepareListingPhoto(file);
        if (generation !== epoch || !publicationFiles.has(localId)) return;
        const preview = publicationDraft.value.photos.find((item) => item.id === localId);
        if (preview && typeof URL.createObjectURL === 'function') {
          revoke(preview.src);
          preview.src = URL.createObjectURL(thumb);
        }
        const id = await marketplaceService.uploadImage(full, thumb);
        if (!id) throw new Error('Invalid upload response');
        const current = publicationDraft.value.photos.find((item) => item.id === localId);
        if (generation === epoch && current) {
          current.id = id;
          current.uploadState = 'uploaded';
          publicationFiles.delete(localId);
        }
      } catch {
        const current = publicationDraft.value.photos.find((item) => item.id === localId);
        if (generation === epoch && current) current.uploadState = 'error';
      } finally {
        activeUploads--;
        if (uploads.get(localId) === task) uploads.delete(localId);
        pumpUploads();
      }
    })();
    uploads.set(localId, task);
  }
}
export function retryPublicationPhoto(id: string) {
  const photo = publicationDraft.value.photos.find((item) => item.id === id);
  if (photo?.uploadState === 'error') {
    photo.uploadState = 'queued';
    pumpUploads();
  }
}
async function finishUploads() {
  for (const photo of publicationDraft.value.photos) {
    if (photo.uploadState === 'error') photo.uploadState = 'queued';
  }
  pumpUploads();
  while (
    publicationDraft.value.photos.some(
      (photo) => photo.uploadState === 'queued' || photo.uploadState === 'uploading',
    )
  ) {
    // A photo that nothing is sending will not change state: waiting would hang the tab.
    if (!uploads.size) throw new Error('Photo upload failed');
    await Promise.all([...uploads.values()]);
    pumpUploads();
  }
  if (publicationDraft.value.photos.some((photo) => photo.uploadState === 'error'))
    throw new Error('Photo upload failed');
}

export function resetPublication() {
  epoch++;
  publicationDraft.value.photos.forEach((photo) => revoke(photo.src));
  publicationDraft.value = newDraft();
  publicationStep.value = 1;
  publicationFiles.clear();
  editingListingId.value = '';
}
onSessionCleared(() => {
  resetPublication();
  pendingConversation.value = null;
});

export function beginEdit(listing: Listing) {
  resetPublication();
  editingListingId.value = listing.id;
  publicationDraft.value = {
    title: listing.title,
    description: listing.description,
    price: listing.price,
    campus: listing.campus,
    category: listing.category,
    condition: listing.offerType === 'product' ? listing.condition : '',
    offerType: listing.offerType,
    availability: listing.continuous ? 'continuous' : 'single',
    photos: listing.gallery.map((photo) => ({ id: photo.id, src: photo.src, name: listing.title })),
  };
}

/** Reuses the original photos and terms in a new listing; confirmation still requires review. */
export function beginRepublish(listing: Listing) {
  beginEdit(listing);
  editingListingId.value = '';
}

export function addPublicationPhoto(photo: ListingPhoto, file: File) {
  if (publicationDraft.value.photos.length >= maxListingPhotos) return;
  publicationFiles.set(photo.id, file);
  publicationDraft.value.photos.push({ ...photo, uploadState: 'queued' });
  queueMicrotask(pumpUploads);
}

export function removePublicationPhoto(id: string) {
  const photo = publicationDraft.value.photos.find((item) => item.id === id);
  if (photo) revoke(photo.src);
  publicationFiles.delete(id);
  publicationDraft.value.photos = publicationDraft.value.photos.filter((photo) => photo.id !== id);
}

/** The first photo is the cover, so promoting one moves it to the front and keeps the rest in order. */
export function makePublicationCover(id: string) {
  const photos = publicationDraft.value.photos;
  const cover = photos.find((photo) => photo.id === id);
  if (cover) publicationDraft.value.photos = [cover, ...photos.filter((photo) => photo.id !== id)];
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
    String(draft.price).trim() === '' ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 99999999.99 ||
    Math.abs(price * 100 - Math.round(price * 100)) > 0.00001
  )
    errors.price = 'invalidPrice';
  if (!campuses.includes(draft.campus as (typeof campuses)[number]))
    errors.campus = 'requiredCampus';
  if (!productionCategories.includes(draft.category as (typeof productionCategories)[number]))
    errors.category = 'requiredCategory';
  if (draft.offerType === 'product' && !productConditions.includes(draft.condition as Condition))
    errors.condition = 'requiredCondition';
  if (includeImage && (draft.photos.length < 1 || draft.photos.length > maxListingPhotos))
    errors.photos = 'requiredPhotos';
  return errors;
}

export async function confirmPublication() {
  if (publishing.value) return null;
  if (Object.keys(validatePublication(undefined, true)).length) throw new Error('Invalid draft');
  publishing.value = true;
  const draft = publicationDraft.value;
  const editId = editingListingId.value;
  try {
    await finishUploads();
    if (publicationDraft.value !== draft) throw new Error('Publication cancelled');
    const input: ListingInput = {
      title: draft.title.trim(),
      description: draft.description.trim(),
      price: Number(draft.price),
      campus: draft.campus as ListingInput['campus'],
      category: apiCategory(draft.category),
      type: draft.offerType,
      continuous: draft.offerType !== 'product' && draft.availability === 'continuous',
      condition: draft.offerType === 'product' ? apiCondition(draft.condition) || null : null,
      imageIds: draft.photos.map((photo) => photo.id),
    };
    const listing = editId
      ? await marketplaceService.update(editId, input)
      : await marketplaceService.publish(input);
    resetPublication();
    return listing;
  } finally {
    publishing.value = false;
  }
}
