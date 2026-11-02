<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AppShell from '@/layouts/AppShell.vue';
import { SUPPORT_EMAIL, installHelpTermsMessages } from '@/i18n/helpTermsMessages';
import '@/assets/styles/information.css';
installHelpTermsMessages();
const { t } = useI18n();
const questions = [
  'payments',
  'meetings',
  'identity',
  'reviews',
  'problems',
  'publishing',
  'searching',
  'evidence',
  'safety',
  'deletion',
];
</script>
<template>
  <AppShell public-page>
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'catalog' }">{{ t('preview.marketplace') }}</RouterLink> /
      {{ t('information.helpName') }}
    </p>
    <section class="preview-heading information-heading">
      <p class="preview-eyebrow">{{ t('information.helpName') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('information.helpTitle') }}</h1>
      <p>{{ t('information.helpSubtitle') }}</p>
    </section>
    <div class="help-layout">
      <section class="information-card help-faq" aria-labelledby="faq-title">
        <h2 id="faq-title">{{ t('information.faqTitle') }}</h2>
        <details v-for="(question, index) in questions" :key="question" :open="index < 2">
          <summary>{{ t('information.faq.' + question + '.question') }}</summary>
          <p>{{ t('information.faq.' + question + '.answer') }}</p>
        </details>
      </section>
      <aside
        id="soporte"
        class="information-card help-support"
        tabindex="-1"
        aria-labelledby="support-title"
      >
        <h2 id="support-title">{{ t('information.supportTitle') }}</h2>
        <p>{{ t('information.supportText') }}</p>
        <a class="information-email" :href="'mailto:' + SUPPORT_EMAIL">{{ SUPPORT_EMAIL }}</a>
        <a
          class="preview-link-button preview-link-button--primary"
          :href="'mailto:' + SUPPORT_EMAIL"
          aria-describedby="email-help"
          ><i class="pi pi-envelope" aria-hidden="true" />{{ t('information.openEmail') }}</a
        >
        <p id="email-help" class="information-muted">{{ t('information.emailHelp') }}</p>
        <RouterLink class="preview-link-button" :to="{ name: 'support' }"
          ><i class="pi pi-comment" aria-hidden="true" />{{ t('information.support') }}</RouterLink
        >
        <RouterLink class="preview-link-button" :to="{ name: 'terms' }"
          ><i class="pi pi-shield" aria-hidden="true" />{{ t('information.terms') }}</RouterLink
        >
      </aside>
    </div>
  </AppShell>
</template>
