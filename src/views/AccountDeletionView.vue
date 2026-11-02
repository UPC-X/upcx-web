<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import '@/assets/styles/information.css';
const { t } = useI18n();
const route = useRoute();
const deleted = computed(() => route.query.estado === 'eliminada');
</script>
<template>
  <AppShell public-page>
    <section class="preview-heading information-heading">
      <p class="preview-eyebrow">{{ t('deletion.pageEyebrow') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('deletion.pageTitle') }}</h1>
      <p>{{ t('deletion.pageSubtitle') }}</p>
    </section>
    <article class="information-card deletion-page">
      <aside v-if="deleted" class="information-draft" role="status">
        <h2>{{ t('deletion.doneTitle') }}</h2>
        <p>{{ t('deletion.doneText') }}</p>
      </aside>
      <section v-else>
        <h2>{{ t('deletion.howTitle') }}</h2>
        <ol>
          <li>{{ t('deletion.stepSignIn') }}</li>
          <li>{{ t('deletion.stepDeals') }}</li>
          <li>{{ t('deletion.stepConfirm') }}</li>
        </ol>
        <RouterLink
          class="preview-link-button"
          :to="{ name: 'profile', query: { section: 'preferencias' } }"
          >{{ t('deletion.goProfile') }}</RouterLink
        >
      </section>
      <section>
        <h2>{{ t('deletion.removedTitle') }}</h2>
        <p>{{ t('deletion.removedText') }}</p>
      </section>
      <section>
        <h2>{{ t('deletion.keptTitle') }}</h2>
        <p>{{ t('deletion.keptText') }}</p>
      </section>
      <section v-if="!deleted">
        <h2>{{ t('deletion.noMailTitle') }}</h2>
        <p>{{ t('deletion.noMailText') }}</p>
        <RouterLink class="preview-link-button" :to="{ name: 'support' }">{{
          t('information.support')
        }}</RouterLink>
      </section>
    </article>
  </AppShell>
</template>
