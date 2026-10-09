import { computed, type DeepReadonly, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ListingDraft } from '@/features/listings/types';
import type { CatalogListing, ListingDetails } from '@/features/catalog/types';
export function useSellerPresentation(data: Readonly<Ref<DeepReadonly<ListingDraft>>>) {
  const { t, locale } = useI18n();
  const listing = computed<CatalogListing>(() => ({
    id: 'mock-own-listing',
    title: data.value.title,
    price: Number(data.value.price) || 0,
    category: data.value.category || 'calculators',
    campus: data.value.campus || 'Monterrico',
    offerType: data.value.offerType,
    condition: data.value.condition || 'likeNew',
    createdAt: 1,
    image: { src: data.value.photos[0]?.src ?? '', alt: data.value.title },
    seller: { name: 'Camila Rojas', verified: true },
    saved: false,
  }));
  const details = computed<ListingDetails>(() => ({
    seller: {
      name: 'Camila Rojas',
      firstName: 'Camila',
      initials: 'CR',
      rating: 4.8,
      deliveries: 12,
      activeListings: 2,
    },
    paragraphs: [data.value.description],
    gallery: data.value.photos.map((photo) => ({ src: photo.src, alt: data.value.title })),
    review: t('seller.review'),
  }));
  const price = computed(() =>
    new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
      style: 'currency',
      currency: 'PEN',
      minimumFractionDigits: 2,
    }).format(Number(data.value.price) || 0),
  );
  const conditionLabel = computed(() =>
    data.value.offerType === 'product'
      ? t('preview.conditions.' + data.value.condition)
      : t('seller.noCondition.' + data.value.offerType),
  );
  const availabilityLabel = computed(() => t('seller.availability.' + data.value.availability));
  return { listing, details, price, conditionLabel, availabilityLabel };
}
