<script setup lang="ts">
import { useI18n } from 'vue-i18n';
defineProps<{ step: number }>();
const { t } = useI18n();
</script>
<template>
  <ol class="seller-steps">
    <li
      v-for="(key, index) in ['information', 'photos', 'review']"
      :key="key"
      :aria-current="step === index + 1 ? 'step' : undefined"
    >
      <span>{{ index + 1 }}</span
      >{{ t('seller.steps.' + key) }}
    </li>
  </ol>
</template>
