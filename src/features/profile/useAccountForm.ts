import { reactive, ref } from 'vue';
import type { Campus } from '@/features/catalog/types';
import { authService, currentStudent } from '@/services/authService';

export const PROFILE_NAME_MAX = 80;
export const PROFILE_CAREER_MAX = 80;
export const PROFILE_CYCLE_MAX = 20;
export const PAYMENT_PHONE = /^[0-9]{9}$/;

export type AccountField = 'name' | 'career' | 'cycle' | 'paymentPhone';
export type AccountError = 'required' | 'tooLong' | 'invalidPhone';
export type AccountErrors = Partial<Record<AccountField, AccountError>>;

const optional = (value: string) => value.trim() || null;

/** Editable account fields of the signed-in student, validated before PUT /me/profile. */
export function useAccountForm() {
  const draft = reactive({
    name: '',
    campus: '' as Campus | '',
    career: '',
    cycle: '',
    paymentPhone: '',
  });
  const errors = ref<AccountErrors>({});
  const saving = ref(false);
  const saved = ref(false);
  const failed = ref(false);

  function fill() {
    const student = currentStudent.value;
    draft.name = student?.name ?? '';
    draft.campus = student?.campus ?? '';
    draft.career = student?.career ?? '';
    draft.cycle = student?.cycle ?? '';
    draft.paymentPhone = student?.payment_phone ?? '';
  }

  function validate(): AccountErrors {
    const next: AccountErrors = {};
    const name = draft.name.trim();
    if (!name) next.name = 'required';
    else if (name.length > PROFILE_NAME_MAX) next.name = 'tooLong';
    if (draft.career.trim().length > PROFILE_CAREER_MAX) next.career = 'tooLong';
    if (draft.cycle.trim().length > PROFILE_CYCLE_MAX) next.cycle = 'tooLong';
    const phone = draft.paymentPhone.trim();
    const unchanged = phone === (currentStudent.value?.payment_phone ?? '').trim();
    if (phone && !unchanged && !PAYMENT_PHONE.test(phone)) next.paymentPhone = 'invalidPhone';
    return next;
  }

  async function save() {
    saved.value = false;
    failed.value = false;
    errors.value = validate();
    if (Object.keys(errors.value).length) return false;
    saving.value = true;
    try {
      await authService.updateProfile({
        name: draft.name.trim(),
        campus: draft.campus || null,
        career: optional(draft.career),
        cycle: optional(draft.cycle),
        // The account language is not edited here; the browser language is a separate preference.
        language: currentStudent.value?.language ?? 'es',
        paymentPhone: optional(draft.paymentPhone),
      });
      fill();
      saved.value = true;
      return true;
    } catch {
      failed.value = true;
      return false;
    } finally {
      saving.value = false;
    }
  }

  fill();
  return { draft, errors, saving, saved, failed, save };
}
