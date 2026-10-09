import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue';
import {
  buildSupportMail,
  validateSupportDraft,
  type SupportDraft,
  type SupportField,
  type SupportMailLabels,
} from './supportContact';

export function useSupportContact(labels: () => SupportMailLabels) {
  const draft = reactive<SupportDraft>({ name: '', email: '', subject: '', description: '' });
  const errors = ref<Partial<Record<SupportField, string>>>({});
  const prepared = shallowRef<SupportDraft | null>(null);
  const mail = computed(() => (prepared.value ? buildSupportMail(prepared.value, labels()) : null));
  const copying = ref(false),
    copyState = ref<'idle' | 'copied' | 'manual'>('idle');
  let disposed = false;
  watch(mail, () => {
    copyState.value = 'idle';
  });
  function prepare() {
    if (disposed || copying.value) return;
    errors.value = validateSupportDraft(draft);
    const first = (Object.keys(errors.value) as SupportField[])[0];
    if (!first) prepared.value = { ...draft };
    return first;
  }
  function edit() {
    if (!copying.value) prepared.value = null;
  }
  function clearError(field: SupportField) {
    delete errors.value[field];
  }
  async function copy() {
    if (disposed || copying.value || !mail.value) return;
    const text = mail.value.text;
    copying.value = true;
    copyState.value = 'idle';
    try {
      await navigator.clipboard.writeText(text);
      if (!disposed && mail.value?.text === text) copyState.value = 'copied';
    } catch {
      if (!disposed && mail.value?.text === text) copyState.value = 'manual';
    } finally {
      if (!disposed) copying.value = false;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    Object.assign(draft, { name: '', email: '', subject: '', description: '' });
    prepared.value = null;
    errors.value = {};
    copyState.value = 'idle';
  });
  return { draft, errors, prepared, mail, copying, copyState, prepare, edit, clearError, copy };
}
