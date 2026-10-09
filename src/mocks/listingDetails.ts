import type { AppLocale } from '@/i18n';
import type { CatalogListing, ListingDetails } from '@/features/catalog/types';
import calculatorSecondary from './assets/calculator-secondary.svg';

// Descriptions and reputation are fictional and never sent to the API.
const descriptions = {
  es_419: {
    'mock-calculator': [
      'Calculadora científica en buen estado. Ideal para los cursos de ciencias. Incluye tapa protectora y todas las teclas funcionan correctamente.',
      'Podemos coordinar la entrega en la biblioteca de Monterrico. Puedes revisarla durante el encuentro.',
    ],
    'mock-book': [
      'Libro de cálculo, volumen I, en buen estado. Incluye ejercicios para repasar los cursos de matemáticas.',
      'La entrega se coordina en el campus Monterrico. Este aviso ya tiene una coordinación y está reservado.',
    ],
    'mock-headphones': [
      'Audífonos inalámbricos en buen estado, con estuche de carga. Puedes comprobar su funcionamiento durante el encuentro.',
      'Podemos coordinar la entrega en el campus San Miguel.',
    ],
  },
  en_US: {
    'mock-calculator': [
      'Scientific calculator in good condition. Ideal for science courses. Includes a protective cover and all keys work correctly.',
      'We can arrange the exchange at the Monterrico library. You can inspect it when we meet.',
    ],
    'mock-book': [
      'Calculus book, volume I, in good condition. Includes exercises to review mathematics courses.',
      'Exchange at the Monterrico campus. This listing already has an arrangement and is reserved.',
    ],
    'mock-headphones': [
      'Wireless headphones in good condition, with a charging case. You can check that they work when we meet.',
      'We can arrange the exchange at the San Miguel campus.',
    ],
  },
} as const;
const sellers = {
  'mock-calculator': {
    name: 'Camila Rojas',
    firstName: 'Camila',
    initials: 'CR',
    rating: 4.8,
    deliveries: 12,
    activeListings: 2,
  },
  'mock-book': {
    name: 'Alex Rivera',
    firstName: 'Alex',
    initials: 'AR',
    rating: 4.7,
    deliveries: 8,
    activeListings: 1,
  },
  'mock-headphones': {
    name: 'Valeria Torres',
    firstName: 'Valeria',
    initials: 'VT',
    rating: 4.9,
    deliveries: 6,
    activeListings: 1,
  },
} as const;
export function getMockListingDetails(
  listing: CatalogListing,
  locale: AppLocale,
): ListingDetails | null {
  if (!import.meta.env.DEV) throw new Error('Development-only mock details');
  const id = listing.id as keyof typeof sellers;
  if (!Object.hasOwn(sellers, id)) return null;
  return {
    seller: { ...sellers[id] },
    paragraphs: [...descriptions[locale][id]],
    gallery: [
      { ...listing.image },
      { ...listing.image, src: id === 'mock-calculator' ? calculatorSecondary : listing.image.src },
    ],
    review:
      locale === 'en_US'
        ? 'On time, and the product was as described.'
        : 'Puntual y producto según lo descrito.',
  };
}
