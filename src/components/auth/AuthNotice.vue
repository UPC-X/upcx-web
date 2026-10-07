<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    message: string;
    severity?: 'error' | 'success' | 'warn';
  }>(),
  { severity: 'error' },
);
</script>

<template>
  <div
    class="auth-notice"
    :class="'auth-notice--' + severity"
    :role="severity === 'error' ? 'alert' : 'status'"
  >
    <i
      :class="
        severity === 'error'
          ? 'pi pi-exclamation-triangle'
          : severity === 'warn'
            ? 'pi pi-info-circle'
            : 'pi pi-shield'
      "
      aria-hidden="true"
    />
    <div>
      <strong>{{ title }}</strong>
      <p>{{ message }}</p>
      <slot />
    </div>
  </div>
</template>
