import { computed, ref } from 'vue';
import { apiErrorKey } from '@/i18n/apiErrorMessages';
import { ApiError } from '@/services/apiClient';
import { authService, currentStudent } from '@/services/authService';

/** The acceptance of the current terms. Without it the API still lets the student read and close what is open. */
export function useTermsAcceptance() {
  const busy = ref(false),
    error = ref(''),
    outdated = ref(false);
  const pending = computed(() => currentStudent.value?.terms_accepted === false);
  async function accept() {
    if (busy.value) return false;
    busy.value = true;
    error.value = '';
    try {
      await authService.acceptTerms();
      return true;
    } catch (cause) {
      const code = cause instanceof ApiError ? cause.code : null;
      // This build shows text that is no longer in force, so accepting it again cannot work.
      outdated.value = code === 'terms.version_outdated';
      error.value = apiErrorKey(code, 'termsGate.error');
      return false;
    } finally {
      busy.value = false;
    }
  }
  return { pending, busy, error, outdated, accept };
}
