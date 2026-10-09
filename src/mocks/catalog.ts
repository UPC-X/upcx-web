import type { AppLocale } from '@/i18n';
import type { CatalogListing, CatalogSource } from '@/features/catalog/types';
import calculator from './assets/calculator.svg';
import book from './assets/book.svg';
import headphones from './assets/headphones.svg';

export const previewPersona = Object.freeze({ name: 'Sebastián', initials: 'ST', unreadChats: 2 });
export const previewHeroImage = calculator;
const titles = {
  es_419: ['Calculadora científica', 'Libro de cálculo · Vol. I', 'Audífonos inalámbricos'],
  en_US: ['Scientific calculator', 'Calculus book · Vol. I', 'Wireless headphones'],
} as const;
// Fake catalog data is not an authenticated Student or a session.
export function createMockCatalogSource(initialSaved: readonly string[] = []): CatalogSource {
  const savedIds = new Set(initialSaved);
  return {
    async getListings(locale: AppLocale): Promise<CatalogListing[]> {
      if (!import.meta.env.DEV) throw new Error('Development-only mock source');
      const labels = titles[locale];
      return [
        {
          id: 'mock-calculator',
          status: 'available',
          title: labels[0],
          category: 'calculators',
          campus: 'Monterrico',
          offerType: 'product',
          condition: 'likeNew',
          price: 65,
          createdAt: 3,
          seller: { name: 'Camila R.', verified: true },
          image: { src: calculator, alt: labels[0] },
          saved: savedIds.has('mock-calculator'),
        },
        {
          id: 'mock-book',
          status: 'reserved',
          title: labels[1],
          category: 'books',
          campus: 'Monterrico',
          offerType: 'product',
          condition: 'likeNew',
          price: 35,
          createdAt: 2,
          seller: { name: locale === 'en_US' ? 'UPC student' : 'Estudiante UPC', verified: true },
          image: { src: book, alt: labels[1] },
          saved: savedIds.has('mock-book'),
        },
        {
          id: 'mock-headphones',
          status: 'available',
          title: labels[2],
          category: 'technology',
          campus: 'San Miguel',
          offerType: 'product',
          condition: 'likeNew',
          price: 80,
          createdAt: 1,
          seller: { name: locale === 'en_US' ? 'UPC student' : 'Estudiante UPC', verified: true },
          image: { src: headphones, alt: labels[2] },
          saved: savedIds.has('mock-headphones'),
        },
      ];
    },
    async setSaved(id, saved) {
      if (!import.meta.env.DEV) throw new Error('Development-only mock source');
      if (!['mock-calculator', 'mock-book', 'mock-headphones'].includes(id)) {
        throw new Error('Unknown mock listing');
      }
      if (saved) savedIds.add(id);
      else savedIds.delete(id);
    },
  };
}
