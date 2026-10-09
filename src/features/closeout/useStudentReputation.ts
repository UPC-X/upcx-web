import { computed, onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue';
import { marketplaceService } from '@/services/marketplaceService';
import { ApiError } from '@/services/apiClient';
import type { StudentProfile } from '@/types/marketplace';
export const REPUTATION_PAGE_SIZE = 20;
export function useStudentReputation(id: Ref<string>, revision: Ref<string>) {
  const profile = shallowRef<StudentProfile | null>(null),
    loading = ref(false),
    error = ref<number | null>(null);
  let controller: AbortController | undefined,
    generation = 0,
    disposed = false;
  const more = computed(
    () => !!profile.value && profile.value.reviews.length < profile.value.reviewCount,
  );
  async function load(append = false) {
    if (disposed || !id.value || (append && loading.value)) return;
    controller?.abort();
    controller = new AbortController();
    const version = ++generation;
    loading.value = true;
    const offset = append ? (profile.value?.reviews.length ?? 0) : 0;
    try {
      const row = await marketplaceService.student(id.value, controller.signal, {
        limit: REPUTATION_PAGE_SIZE,
        offset,
      });
      if (disposed || version !== generation) return;
      profile.value =
        append && profile.value
          ? {
              ...row,
              reviews: [...profile.value.reviews, ...row.reviews].filter(
                (item, index, all) => all.findIndex((entry) => entry.id === item.id) === index,
              ),
            }
          : row;
      error.value = null;
    } catch (cause) {
      if (!disposed && version === generation) {
        error.value = cause instanceof ApiError ? cause.status : 0;
        if ([401, 403, 404].includes(error.value)) profile.value = null;
      }
    } finally {
      if (!disposed && version === generation) loading.value = false;
    }
  }
  watch(
    [id, revision],
    ([next], previous) => {
      if (next !== previous?.[0]) profile.value = null;
      if (next) void load();
      else {
        controller?.abort();
        generation++;
        profile.value = null;
      }
    },
    { immediate: true },
  );
  onScopeDispose(() => {
    disposed = true;
    generation++;
    controller?.abort();
    profile.value = null;
  });
  return { profile, loading, error, more, load };
}
