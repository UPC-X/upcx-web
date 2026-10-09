import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { currentStudent } from '@/services/authService';
import { publicationDraft } from './publicationState';
import { listingDetails } from '@/mappers/marketplace';
import type { Listing } from '@/types/marketplace';
export function usePublicationPresentation() {
  const { locale } = useI18n();
  const listing = computed<Listing>(() => ({
    id: 'draft',
    sellerId: currentStudent.value?.id ?? '',
    imageId: '',
    title: publicationDraft.value.title,
    description: publicationDraft.value.description,
    price: Number(publicationDraft.value.price) || 0,
    campus: publicationDraft.value.campus || 'Monterrico',
    category: publicationDraft.value.category || 'other',
    condition: publicationDraft.value.condition || 'used',
    offerType: 'product',
    createdAt: Date.now(),
    seller: { name: currentStudent.value?.name ?? '', verified: false },
    image: { src: publicationDraft.value.photos[0]?.src ?? '', alt: publicationDraft.value.title },
    saved: false,
    status: 'available',
  }));
  const details = computed(() => listingDetails(listing.value));
  const price = computed(() =>
    new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
      style: 'currency',
      currency: 'PEN',
    }).format(listing.value.price),
  );
  return { listing, details, price };
}
