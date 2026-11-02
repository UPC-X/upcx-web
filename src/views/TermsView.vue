<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AppShell from '@/layouts/AppShell.vue';
import { PROJECT_TERMS_URL, installHelpTermsMessages } from '@/i18n/helpTermsMessages';
import '@/assets/styles/information.css';
installHelpTermsMessages();
const { t, locale } = useI18n();
const sections = [
  { id: 'comunidad', title: 'communityTitle', text: ['communityText', 'responsibilityText'] },
  { id: 'pagos', title: 'paymentsTitle', text: ['paymentsText', 'meetingsText'] },
  { id: 'privacidad', title: 'privacyTitle', text: ['privacyText', 'visibilityText'] },
  { id: 'consulta', title: 'consultationTitle', text: ['consultationText'] },
];
</script>
<template>
  <AppShell public-page>
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'catalog' }">{{ t('preview.marketplace') }}</RouterLink> /
      {{ t('information.terms') }}
    </p>
    <section class="preview-heading information-heading">
      <p class="preview-eyebrow">{{ t('information.terms') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('information.termsTitle') }}</h1>
      <p>{{ t('information.termsSubtitle') }}</p>
    </section>
    <article class="information-card terms-content">
      <aside class="information-draft" aria-labelledby="draft-title">
        <h2 id="draft-title">{{ t('information.draftTitle') }}</h2>
        <p>{{ t('information.draftText') }}</p>
      </aside>
      <nav class="terms-contents" :aria-label="t('information.contents')">
        <RouterLink
          v-for="section in sections"
          :key="section.id"
          :to="{ name: 'terms', hash: '#' + section.id }"
          >{{ t('information.' + section.title) }}</RouterLink
        >
      </nav>
      <section
        v-for="section in sections"
        :key="section.id"
        :id="section.id"
        tabindex="-1"
        :aria-labelledby="section.id + '-title'"
      >
        <h2 :id="section.id + '-title'">{{ t('information.' + section.title) }}</h2>
        <p v-for="key in section.text" :key="key">{{ t('information.' + key) }}</p>
        <template v-if="section.id === 'privacidad'">
          <h3>{{ t('information.pendingTitle') }}</h3>
          <p>{{ t('information.pendingText') }}</p>
          <RouterLink :to="{ name: 'account-deletion' }">{{
            t('information.accountDeletion')
          }}</RouterLink>
        </template>
        <template v-if="section.id === 'consulta'">
          <p>{{ t('information.referenceText') }}</p>
          <a
            :href="PROJECT_TERMS_URL + '?lang=' + (locale === 'en_US' ? 'en' : 'es')"
            target="_blank"
            rel="noopener noreferrer"
            >{{ t('information.referenceLink') }}</a
          >
          <RouterLink :to="{ name: 'support' }">{{ t('information.support') }}</RouterLink>
        </template>
      </section>
      <RouterLink class="preview-link-button" :to="{ name: 'help' }">{{
        t('information.backHelp')
      }}</RouterLink>
    </article>
  </AppShell>
</template>
