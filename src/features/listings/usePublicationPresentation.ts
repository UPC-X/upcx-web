import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { currentStudent } from '@/services/authService';
import { publicationDraft } from './publicationState';
import { listingDetails } from '@/mappers/marketplace';
import type { Listing } from '@/types/marketplace';

export function usePublicationPresentation() {
  const { locale } = useI18n();
  const listing = computed<Listing>(() => {
    const draft = publicationDraft.value;
    const photos = draft.photos;
    return {
      id: 'draft',
      sellerId: currentStudent.value?.id ?? '',
      imageId: photos[0]?.id ?? '',
      gallery: photos.map((photo) => ({ id: photo.id, src: photo.src })),
      title: draft.title,
      description: draft.description,
      price: Number(draft.price) || 0,
      campus: draft.campus || 'Monterrico',
      category: draft.category || 'other',
      condition: draft.condition || 'used',
      offerType: draft.offerType,
      continuous: draft.offerType !== 'product' && draft.availability === 'continuous',
      createdAt: Date.now(),
      seller: { name: currentStudent.value?.name ?? '', verified: false },
      image: { src: photos[0]?.src ?? '', alt: draft.title },
      saved: false,
      status: 'available',
    };
  });
  const details = computed(() => listingDetails(listing.value));
  const price = computed(() =>
    new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
      style: 'currency',
      currency: 'PEN',
    }).format(listing.value.price),
  );
  return { listing, details, price };
}
