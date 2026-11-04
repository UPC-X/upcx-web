<script setup lang="ts">
import Button from '@/components/ui/Button.vue';
defineProps<{
  busy?: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
}>();
defineEmits<{ cancel: []; confirm: [] }>();
</script>
<template>
  <section class="seller-confirmation">
    <div>
      <i class="pi pi-info-circle" aria-hidden="true" />
      <h1 id="preview-title" tabindex="-1">{{ title }}</h1>
      <p>{{ description }}</p>
      <div class="seller-confirmation-actions">
        <Button
          :disabled="busy"
          severity="secondary"
          :label="cancelLabel"
          @click="$emit('cancel')"
        /><Button :disabled="busy" :label="confirmLabel" @click="$emit('confirm')" />
      </div>
    </div>
  </section>
</template>
