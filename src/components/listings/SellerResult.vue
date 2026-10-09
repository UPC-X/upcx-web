<script setup lang="ts">
import { useI18n } from 'vue-i18n';
defineProps<{ title: string; description: string; icon?: string }>();
const { t } = useI18n();
</script>
<template>
  <section class="seller-result">
    <i :class="'pi ' + (icon || 'pi-shopping-bag')" aria-hidden="true" />
    <h1 id="preview-title" tabindex="-1">{{ title }}</h1>
    <p>{{ description }}</p>
    <div class="seller-result-actions"><slot /></div>
    <aside class="preview-safety">
      <i class="pi pi-shield" aria-hidden="true" />
      <div>
        <strong>{{ t('seller.contextTitle') }}</strong>
        <p>{{ t('seller.context') }}</p>
      </div>
    </aside>
  </section>
</template>
