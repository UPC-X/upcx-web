import { onScopeDispose, ref } from 'vue';
import { authService } from '@/services/authService';

export function useLogout(onSuccess: () => Promise<unknown>) {
  const busy = ref(false),
    error = ref(false);
  let disposed = false;
  async function logout() {
    if (disposed || busy.value) return false;
    busy.value = true;
    error.value = false;
    try {
      await authService.logout();
      if (!disposed) await onSuccess();
      return true;
    } catch {
      if (!disposed) error.value = true;
      return false;
    } finally {
      if (!disposed) busy.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
  });
  return { busy, error, logout };
}
