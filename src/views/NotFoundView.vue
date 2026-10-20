<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AppShell from '@/layouts/AppShell.vue';
import { installNotFoundMessages } from '@/i18n/notFoundMessages';
import '@/assets/styles/information.css';
installNotFoundMessages();
const { t } = useI18n();
</script>
<template>
  <AppShell public-page>
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'catalog' }">{{ t('preview.marketplace') }}</RouterLink> /
      {{ t('notFound.breadcrumb') }}
    </p>
    <section class="preview-heading information-heading">
      <p class="preview-eyebrow">{{ t('notFound.eyebrow') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('notFound.title') }}</h1>
      <p>{{ t('notFound.text') }}</p>
    </section>
    <section class="information-card">
      <div class="not-found-actions">
        <RouterLink
          class="preview-link-button preview-link-button--primary"
          :to="{ name: 'catalog' }"
          >{{ t('notFound.home') }}</RouterLink
        >
        <RouterLink class="preview-link-button" :to="{ name: 'help' }">{{
          t('notFound.help')
        }}</RouterLink>
      </div>
    </section>
  </AppShell>
</template>
