import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  publicationDraft,
  publicationFile,
  publicationImageId,
  beginEdit,
  confirmPublication,
  resetPublication,
  validatePublication,
} from './publicationState';
import { marketplaceService } from '@/services/marketplaceService';
import { clearSession } from '@/services/authService';
vi.mock('@/services/marketplaceService', () => ({
  pendingConversation: { value: null },
  marketplaceService: { uploadImage: vi.fn(), publish: vi.fn(), update: vi.fn() },
}));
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
    photos: [{ id: 'photo', name: 'photo.png', src: 'data:image/png;base64,' }],
  };
  publicationFile.value = new File(['png'], 'photo.png', { type: 'image/png' });
});
describe('production publication draft', () => {
  it('keeps W-07/W-08 in memory and does no upload before confirmation', () => {
    expect(validatePublication(undefined, true)).toEqual({});
    expect(marketplaceService.uploadImage).not.toHaveBeenCalled();
    expect(marketplaceService.publish).not.toHaveBeenCalled();
  });
  it('uploads image then creates only the supported payload and clears draft on success', async () => {
    vi.mocked(marketplaceService.uploadImage).mockResolvedValue('image');
    vi.mocked(marketplaceService.publish).mockResolvedValue({ id: 'created' } as never);
    expect(await confirmPublication()).toMatchObject({ id: 'created' });
    expect(marketplaceService.publish).toHaveBeenCalledWith({
      title: 'Libro',
      description: 'Texto',
      price: 25.5,
      campus: 'Villa',
      category: 'Libros',
      condition: 'Usado',
      imageId: 'image',
    });
    expect(publicationDraft.value.title).toBe('');
    expect(publicationFile.value).toBeNull();
  });
  it('retains the draft and uploaded image after a failed POST for a coherent retry', async () => {
    vi.mocked(marketplaceService.uploadImage).mockResolvedValue('image');
    vi.mocked(marketplaceService.publish)
      .mockRejectedValueOnce(new Error('failed'))
      .mockResolvedValueOnce({ id: 'created' } as never);
    await expect(confirmPublication()).rejects.toThrow('failed');
    expect(publicationDraft.value.title).toBe('Libro');
    expect(publicationImageId.value).toBe('image');
    await confirmPublication();
    expect(marketplaceService.uploadImage).toHaveBeenCalledTimes(1);
  });
  it('edits using the existing image without reuploading', async () => {
    beginEdit({
      id: 'own',
      imageId: 'existing',
      title: 'Libro',
      description: 'Texto',
      price: 20,
      campus: 'Villa',
      category: 'books',
      condition: 'used',
      image: { src: '/api/images/existing' },
    } as never);
    vi.mocked(marketplaceService.update).mockResolvedValue({ id: 'own' } as never);
    await confirmPublication();
    expect(marketplaceService.uploadImage).not.toHaveBeenCalled();
    expect(marketplaceService.update).toHaveBeenCalledWith(
      'own',
      expect.objectContaining({ imageId: 'existing' }),
    );
  });
  it.each([0, -1, 100000000, 1.234, NaN])(
    'rejects price outside the backend contract: %s',
    (price) => {
      publicationDraft.value.price = price;
      expect(validatePublication()).toHaveProperty('price');
    },
  );
  it('rejects unsupported mock categories, conditions and multiple photos', () => {
    publicationDraft.value.category = 'tutoring';
    publicationDraft.value.condition = 'likeNew';
    publicationDraft.value.photos.push({ id: 'two', name: 'two', src: 'two' });
    expect(validatePublication(undefined, true)).toMatchObject({
      category: 'requiredCategory',
      condition: 'requiredCondition',
      photos: 'requiredPhotos',
    });
  });
  it('clears publication data when the session expires', () => {
    clearSession();
    expect(publicationDraft.value.title).toBe('');
    expect(publicationFile.value).toBeNull();
  });
});
