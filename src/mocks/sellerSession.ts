import { readonly, ref, watch } from 'vue';
import type { AppLocale } from '@/i18n';
import type {
  ListingDraft,
  ListingPhoto,
  OwnListingStatus,
  MockConversation,
} from '@/features/listings/types';
import { validateDraft } from '@/features/listings/validation';
import calculator from './assets/calculator.svg';
import calculatorSecondary from './assets/calculator-secondary.svg';

export const sellerPersona = Object.freeze({ name: 'Camila', initials: 'CR', unreadChats: 2 });
function assertDev() {
  if (!import.meta.env.DEV) throw new Error('Development-only seller mock');
}
export function exampleSellerDraft(locale: AppLocale = 'es_419'): ListingDraft {
  return {
    title: locale === 'en_US' ? 'Scientific calculator' : 'Calculadora científica',
    description:
      locale === 'en_US'
        ? 'Scientific calculator in good condition. Includes a protective cover. Exchange at the Monterrico library.'
        : 'Calculadora científica en buen estado. Incluye tapa protectora. Entrega en la biblioteca de Monterrico.',
    price: '65.00',
    campus: 'Monterrico',
    category: 'calculators',
    condition: 'likeNew',
    offerType: 'product',
    availability: 'single',
    photos: [
      { id: 'mock-cover', src: calculator, name: 'calculator.jpg' },
      { id: 'mock-second', src: calculatorSecondary, name: 'calculator-2.jpg' },
    ],
  };
}
const copyDraft = (data: ListingDraft): ListingDraft => ({
  ...data,
  photos: data.photos.map((photo) => ({ ...photo })),
});
export function createMockSellerSession(locale: AppLocale = 'es_419') {
  const draft = ref(exampleSellerDraft(locale));
  const published = ref({
    id: 'mock-own-listing',
    data: copyDraft(draft.value),
    status: 'available' as OwnListingStatus,
    reservationId: null as string | null,
  });
  const editing = ref(false);
  const step = ref<1 | 2>(1);
  const revision = ref(0);
  let committedRevision = -1;
  watch(
    draft,
    () => {
      revision.value++;
    },
    { deep: true, flush: 'sync' },
  );
  const conversations: readonly MockConversation[] = [
    {
      id: 'mock-seller-conversation',
      listingId: published.value.id,
      name: 'Sebastián Torres',
      initials: 'ST',
    },
  ];
  function changed() {
    assertDev();
    revision.value++;
  }
  function beginEdit() {
    assertDev();
    if (['sold', 'withdrawn'].includes(published.value.status))
      throw new Error('Terminal listing cannot be edited');
    draft.value = copyDraft(published.value.data);
    editing.value = true;
    step.value = 1;
    changed();
  }
  function reset(nextLocale: AppLocale = 'es_419') {
    assertDev();
    draft.value = exampleSellerDraft(nextLocale);
    editing.value = false;
    step.value = 1;
    changed();
  }
  function save() {
    assertDev();
    if (Object.keys(validateDraft(draft.value, true)).length)
      throw new Error('Invalid seller draft');
    if (editing.value && ['sold', 'withdrawn'].includes(published.value.status))
      throw new Error('Terminal listing cannot be edited');
    if (
      editing.value &&
      published.value.status === 'reserved' &&
      draft.value.availability !== 'single'
    )
      throw new Error('A reserved offer must stay one-off');
    if (committedRevision === revision.value) {
      if (published.value.status !== 'available')
        throw new Error('Already published listing is not available');
      return published.value.id;
    }
    const data = copyDraft(draft.value);
    if (editing.value) published.value = { ...published.value, data };
    else
      published.value = { id: 'mock-own-listing', data, status: 'available', reservationId: null };
    committedRevision = revision.value;
    editing.value = false;
    return published.value.id;
  }
  function transition(next: OwnListingStatus, conversationId?: string) {
    assertDev();
    const current = published.value;
    const allowed =
      current.status === 'available'
        ? [
            'paused',
            'withdrawn',
            ...(current.data.availability === 'single' ? ['reserved', 'sold'] : []),
          ]
        : current.status === 'reserved'
          ? ['sold', 'withdrawn']
          : current.status === 'paused'
            ? ['available', 'withdrawn']
            : [];
    if (!allowed.includes(next)) throw new Error('Invalid seller state transition');
    const conversation = conversations.find(
      (entry) => entry.id === conversationId && entry.listingId === current.id,
    );
    if (next === 'reserved' && !conversation)
      throw new Error('Reservation must belong to this listing');
    published.value = {
      ...current,
      status: next,
      reservationId: next === 'reserved' ? conversation!.id : null,
    };
  }
  function addPhotos(photos: ListingPhoto[]) {
    assertDev();
    draft.value.photos.push(...photos.map((photo) => ({ ...photo })));
    changed();
  }
  function removePhoto(id: string) {
    assertDev();
    draft.value.photos = draft.value.photos.filter((photo) => photo.id !== id);
    changed();
  }
  function setCover(id: string) {
    assertDev();
    const photo = draft.value.photos.find((entry) => entry.id === id);
    if (!photo) return;
    draft.value.photos = [photo, ...draft.value.photos.filter((entry) => entry.id !== id)];
    changed();
  }
  return {
    draft,
    step,
    editing: readonly(editing),
    published: readonly(published),
    conversations,
    changed,
    beginEdit,
    reset,
    save,
    transition,
    addPhotos,
    removePhoto,
    setCover,
  };
}
export const sellerSession = createMockSellerSession();
