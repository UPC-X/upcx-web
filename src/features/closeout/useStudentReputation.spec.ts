import { effectScope, nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStudentReputation } from './useStudentReputation';
import { marketplaceService } from '@/services/marketplaceService';
import { ApiError } from '@/services/apiClient';
import type { StudentProfile } from '@/types/marketplace';
vi.mock('@/services/marketplaceService', () => ({ marketplaceService: { student: vi.fn() } }));
const profile: StudentProfile = {
  id: 'seller',
  name: 'Ana',
  rating: 4.5,
  reviewCount: 21,
  salesCount: 0,
  noShowDeclarations: 0,
  ratingBreakdown: {},
  blockedByMe: false,
  reviews: Array.from({ length: 20 }, (_, i) => ({
    id: String(i),
    reviewerName: 'Bruno',
    rating: 5,
    comment: 'Gracias',
    createdAt: '2026-10-08T12:00:00Z',
  })),
};
let scope: ReturnType<typeof effectScope>;
const flush = async () => {
  for (let i = 0; i < 4; i++) await nextTick();
};
beforeEach(() => {
  scope = effectScope();
  vi.resetAllMocks();
  vi.mocked(marketplaceService.student).mockResolvedValue(profile);
});
afterEach(() => scope.stop());
describe('public reputation sourced from API', () => {
  it('paginates reviews and keeps global rating/count from server', async () => {
    const state = scope.run(() => useStudentReputation(ref('seller'), ref('')))!;
    await flush();
    expect(state.profile.value?.rating).toBe(4.5);
    expect(state.more.value).toBe(true);
    vi.mocked(marketplaceService.student).mockResolvedValueOnce({
      ...profile,
      reviews: [{ ...profile.reviews[0]!, id: '20' }],
    });
    await state.load(true);
    expect(state.profile.value?.reviews).toHaveLength(21);
    expect(state.more.value).toBe(false);
    expect(marketplaceService.student).toHaveBeenLastCalledWith('seller', expect.any(AbortSignal), {
      limit: 20,
      offset: 20,
    });
  });
  it('refreshes reputation when a newly persisted review changes the revision', async () => {
    const revision = ref('');
    scope.run(() => useStudentReputation(ref('seller'), revision));
    await flush();
    revision.value = 'review-id';
    await flush();
    expect(marketplaceService.student).toHaveBeenCalledTimes(2);
  });
  it('aborts and ignores a late response when the profile component is disposed', async () => {
    let done!: (row: StudentProfile) => void;
    vi.mocked(marketplaceService.student).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    const state = scope.run(() => useStudentReputation(ref('seller'), ref('')))!;
    const signal = vi.mocked(marketplaceService.student).mock.calls[0]![1]!;
    scope.stop();
    expect(signal.aborted).toBe(true);
    done(profile);
    await flush();
    expect(state.profile.value).toBeNull();
  });
  it('removes stale profile data after access is denied', async () => {
    const state = scope.run(() => useStudentReputation(ref('seller'), ref('')))!;
    await flush();
    vi.mocked(marketplaceService.student).mockRejectedValue(new ApiError('Rejected', 403));
    await state.load();
    expect(state.error.value).toBe(403);
    expect(state.profile.value).toBeNull();
  });
});
