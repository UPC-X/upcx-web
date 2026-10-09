<script setup lang="ts">
import Tag from 'primevue/tag';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const capabilities = [
  { key: 'vue', icon: 'pi pi-code' },
  { key: 'router', icon: 'pi pi-sitemap' },
  { key: 'ui', icon: 'pi pi-palette' },
  { key: 'i18n', icon: 'pi pi-language' },
] as const;
</script>

<template>
  <section class="foundation" aria-labelledby="foundation-title">
    <div class="foundation__intro">
      <p class="eyebrow">{{ t('foundation.eyebrow') }}</p>
      <h1 id="foundation-title">{{ t('foundation.title') }}</h1>
      <p class="foundation__lead">{{ t('foundation.description') }}</p>
      <Tag :value="t('foundation.status')" severity="success" icon="pi pi-check-circle" />
    </div>

    <div class="foundation__panel">
      <div>
        <p class="eyebrow">UPC-X</p>
        <h2>{{ t('foundation.nextTitle') }}</h2>
        <p>{{ t('foundation.nextDescription') }}</p>
      </div>

      <ul class="capability-list" aria-label="Technical capabilities">
        <li v-for="capability in capabilities" :key="capability.key">
          <i :class="capability.icon" aria-hidden="true"></i>
          <span>{{ t(`foundation.capabilities.${capability.key}`) }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>
