import { onScopeDispose, ref } from 'vue';
import { ApiError } from '@/services/apiClient';
import { paymentEvidenceService } from '@/services/paymentEvidenceService';
export function usePrivateEvidenceImage(id: string) {
  const url = ref(''),
    loading = ref(false),
    error = ref<number | null>(null);
  let controller: AbortController | undefined,
    disposed = false;
  async function load() {
    if (disposed || loading.value) return;
    if (url.value) URL.revokeObjectURL(url.value);
    url.value = '';
    loading.value = true;
    error.value = null;
    controller = new AbortController();
    try {
      const blob = await paymentEvidenceService.image(id, controller.signal);
      if (!disposed) url.value = URL.createObjectURL(blob);
    } catch (cause) {
      if (!disposed) error.value = cause instanceof ApiError ? cause.status : 0;
    } finally {
      if (!disposed) loading.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    controller?.abort();
    if (url.value) URL.revokeObjectURL(url.value);
    url.value = '';
  });
  return { url, loading, error, load };
}
