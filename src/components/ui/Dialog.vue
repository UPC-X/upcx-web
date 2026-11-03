<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    visible?: boolean;
    header?: string;
    modal?: boolean;
    closable?: boolean;
    closeOnEscape?: boolean;
    closeButtonProps?: Record<string, unknown>;
  }>(),
  { closable: true, closeOnEscape: true },
);
const emit = defineEmits<{ 'update:visible': [visible: boolean] }>();
const { t } = useI18n();
const dialog = ref<HTMLDialogElement>();
const titleId = useId();
let previousFocus: HTMLElement | null = null;
watch(
  () => props.visible,
  async (visible) => {
    if (visible) previousFocus = document.activeElement as HTMLElement | null;
    await nextTick();
    if (visible && props.visible && dialog.value && !dialog.value.open) {
      if (typeof dialog.value.showModal === 'function') dialog.value.showModal();
      else dialog.value.setAttribute('open', ''); // DOM-only test environments.
    } else if (!visible) previousFocus?.focus({ preventScroll: true });
  },
  { immediate: true },
);
function trapFocus(event: KeyboardEvent) {
  if (event.key !== 'Tab' || !dialog.value) return;
  const controls = [
    ...dialog.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ].filter((element) => element.getClientRects().length > 0 && element.tabIndex >= 0);
  const first = controls[0];
  const last = controls.at(-1);
  if (!first) {
    event.preventDefault();
    dialog.value.focus();
    return;
  }
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
function cancel(event: Event) {
  event.preventDefault();
  if (props.closeOnEscape) emit('update:visible', false);
}
function closed() {
  // Chromium closes a modal on a repeated Escape even though `cancel` was refused,
  // which would let it through while the dialog must stay, such as during a request.
  if (props.visible && !props.closeOnEscape && typeof dialog.value?.showModal === 'function')
    dialog.value.showModal();
  else emit('update:visible', false);
}
onBeforeUnmount(() => {
  if (props.visible) previousFocus?.focus({ preventScroll: true });
});
</script>
<template>
  <Teleport to="body">
    <dialog
      v-if="visible"
      ref="dialog"
      v-bind="$attrs"
      class="p-dialog"
      role="dialog"
      tabindex="-1"
      @keydown="trapFocus"
      :aria-modal="true"
      :aria-labelledby="titleId"
      @cancel="cancel"
      @close="closed"
    >
      <div class="p-dialog-header">
        <h2 :id="titleId" class="p-dialog-title">{{ header }}</h2>
        <button
          v-if="closable"
          type="button"
          class="p-dialog-close-button"
          :aria-label="t('auth.close')"
          v-bind="closeButtonProps"
          @click="emit('update:visible', false)"
        >
          <i class="pi pi-times" aria-hidden="true" />
        </button>
      </div>
      <div class="p-dialog-content"><slot /></div>
      <div v-if="$slots.footer" class="p-dialog-footer"><slot name="footer" /></div>
    </dialog>
  </Teleport>
</template>
