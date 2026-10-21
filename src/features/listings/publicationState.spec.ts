import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addPublicationPhoto,
  beginEdit,
  beginRepublish,
  confirmPublication,
  makePublicationCover,
  maxListingPhotos,
  publicationDraft,
  publicationFiles,
  removePublicationPhoto,
  resetPublication,
  validatePublication,
} from './publicationState';
import { marketplaceService } from '@/services/marketplaceService';
import { clearSession } from '@/services/authService';

vi.mock('@/services/marketplaceService', () => ({
  pendingConversation: { value: null },
  marketplaceService: { uploadImage: vi.fn(), publish: vi.fn(), update: vi.fn() },
}));

const photo = (id: string) => ({ id, name: `${id}.png`, src: `data:image/png;base64,${id}` });
const file = (name: string) => new File(['png'], name, { type: 'image/png' });

beforeEach(() => {
  resetPublication();
  vi.clearAllMocks();
  publicationDraft.value = {
    title: 'Libro',
    description: 'Texto',
    price: '25.50',
    campus: 'Villa',
    category: 'books',
    condition: 'used',
    offerType: 'product',
    availability: 'single',
    photos: [],
  };
  addPublicationPhoto(photo('local-1'), file('local-1.png'));
});

describe('production publication draft', () => {
  it('republishes an earlier free listing with POST and the existing image ids', async () => {
    beginRepublish({
      id: 'sold',
      title: 'Libro',
      description: 'Texto',
      price: 0,
      campus: 'Villa',
      category: 'books',
      offerType: 'product',
      condition: 'used',
      continuous: false,
      gallery: [{ id: 'existing', src: '/api/images/existing' }],
    } as never);
    vi.mocked(marketplaceService.publish).mockResolvedValue({ id: 'new' } as never);
    await confirmPublication();
    expect(marketplaceService.uploadImage).not.toHaveBeenCalled();
    expect(marketplaceService.update).not.toHaveBeenCalled();
    expect(marketplaceService.publish).toHaveBeenCalledWith(
      expect.objectContaining({ price: 0, imageIds: ['existing'] }),
    );
  });
  it('keeps W-07/W-08 in memory and does no upload before confirmation', () => {
    expect(validatePublication(undefined, true)).toEqual({});
    expect(marketplaceService.uploadImage).not.toHaveBeenCalled();
    expect(marketplaceService.publish).not.toHaveBeenCalled();
  });

  it('uploads each local photo in order, then publishes the product payload', async () => {
    addPublicationPhoto(photo('local-2'), file('local-2.png'));
    vi.mocked(marketplaceService.uploadImage)
      .mockResolvedValueOnce('image-1')
      .mockResolvedValueOnce('image-2');
    vi.mocked(marketplaceService.publish).mockResolvedValue({ id: 'created' } as never);
    expect(await confirmPublication()).toMatchObject({ id: 'created' });
    expect(marketplaceService.uploadImage).toHaveBeenCalledTimes(2);
    expect(marketplaceService.publish).toHaveBeenCalledWith({
      title: 'Libro',
      description: 'Texto',
      price: 25.5,
      campus: 'Villa',
      category: 'Libros',
      type: 'product',
      continuous: false,
      condition: 'Usado',
      imageIds: ['image-1', 'image-2'],
    });
    expect(publicationDraft.value.title).toBe('');
    expect(publicationFiles.size).toBe(0);
  });

  it('keeps uploaded ids after a failed POST so a retry does not upload again', async () => {
    vi.mocked(marketplaceService.uploadImage).mockResolvedValue('image-1');
    vi.mocked(marketplaceService.publish)
      .mockRejectedValueOnce(new Error('failed'))
      .mockResolvedValueOnce({ id: 'created' } as never);
    await expect(confirmPublication()).rejects.toThrow('failed');
    expect(publicationDraft.value.title).toBe('Libro');
    expect(publicationDraft.value.photos[0]!.id).toBe('image-1');
    await confirmPublication();
    expect(marketplaceService.uploadImage).toHaveBeenCalledTimes(1);
    expect(marketplaceService.publish).toHaveBeenLastCalledWith(
      expect.objectContaining({ imageIds: ['image-1'] }),
    );
  });

  it('edits with the existing photo ids without reuploading', async () => {
    beginEdit({
      id: 'own',
      title: 'Libro',
      description: 'Texto',
      price: 20,
      campus: 'Villa',
      category: 'books',
      offerType: 'product',
      condition: 'used',
      continuous: false,
      gallery: [
        { id: 'existing', src: '/api/images/existing' },
        { id: 'second', src: '/api/images/second' },
      ],
    } as never);
    vi.mocked(marketplaceService.update).mockResolvedValue({ id: 'own' } as never);
    await confirmPublication();
    expect(marketplaceService.uploadImage).not.toHaveBeenCalled();
    expect(marketplaceService.update).toHaveBeenCalledWith(
      'own',
      expect.objectContaining({ imageIds: ['existing', 'second'] }),
    );
  });

  it('sends services and tutoring without condition, and continuous only when recurring', async () => {
    publicationDraft.value.offerType = 'tutoring';
    publicationDraft.value.condition = '';
    publicationDraft.value.availability = 'continuous';
    vi.mocked(marketplaceService.uploadImage).mockResolvedValue('image-1');
    vi.mocked(marketplaceService.publish).mockResolvedValue({ id: 'created' } as never);
    await confirmPublication();
    expect(marketplaceService.publish).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'tutoring', continuous: true, condition: null }),
    );
  });

  it('rejects an unsupported price, category or condition', () => {
    for (const price of ['', -1, 100000000, 1.234, NaN]) {
      publicationDraft.value.price = price;
      expect(validatePublication()).toHaveProperty('price');
    }
    publicationDraft.value.price = '25.50';
    publicationDraft.value.category = 'tutoring';
    publicationDraft.value.condition = 'broken' as never;
    expect(validatePublication()).toMatchObject({ condition: 'requiredCondition' });
  });

  it('caps the draft at five photos and moves the chosen photo to the cover position', () => {
    for (let index = 2; index <= maxListingPhotos; index++)
      addPublicationPhoto(photo(`local-${index}`), file(`local-${index}.png`));
    addPublicationPhoto(photo('extra'), file('extra.png'));
    expect(publicationDraft.value.photos).toHaveLength(maxListingPhotos);
    expect(publicationFiles.has('extra')).toBe(false);
    makePublicationCover('local-3');
    expect(publicationDraft.value.photos.map((item) => item.id)[0]).toBe('local-3');
    removePublicationPhoto('local-3');
    expect(publicationFiles.has('local-3')).toBe(false);
  });

  it('rejects an empty or oversized gallery at confirmation', () => {
    publicationDraft.value.photos = [];
    expect(validatePublication(undefined, true)).toMatchObject({ photos: 'requiredPhotos' });
    publicationDraft.value.photos = Array.from({ length: maxListingPhotos + 1 }, (_, i) =>
      photo(`extra-${i}`),
    );
    expect(validatePublication(undefined, true)).toMatchObject({ photos: 'requiredPhotos' });
  });

  it('clears publication data when the session expires', () => {
    clearSession();
    expect(publicationDraft.value.title).toBe('');
    expect(publicationFiles.size).toBe(0);
  });
});
