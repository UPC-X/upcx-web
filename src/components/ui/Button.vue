<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string;
    icon?: string;
    type?: 'button' | 'submit' | 'reset';
    severity?: string;
    disabled?: boolean;
    loading?: boolean;
    text?: boolean;
    outlined?: boolean;
    rounded?: boolean;
    size?: 'small';
  }>(),
  { type: 'button' },
);
</script>
<template>
  <button
    :type="type"
    class="p-button"
    :class="[
      severity && 'p-button-' + severity,
      {
        'p-button-text': text,
        'p-button-outlined': outlined,
        'p-button-rounded': rounded,
        'p-button-sm': size === 'small',
      },
    ]"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <i
      v-if="loading || icon"
      :class="loading ? 'pi pi-spinner pi-spin' : icon"
      aria-hidden="true"
    />
    <span v-if="label" class="p-button-label">{{ label }}</span
    ><slot />
  </button>
</template>
