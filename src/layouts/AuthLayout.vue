<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { ref } from 'vue';
import Dialog from 'primevue/dialog';
import { setLocale } from '@/i18n';
import AuthStory from '@/components/auth/AuthStory.vue';
import BrandMark from '@/components/common/BrandMark.vue';

const { t, locale } = useI18n();
const resource = ref<'help' | 'terms'>('help');
const resourceVisible = ref(false);
function openResource(value: 'help' | 'terms') {
  resource.value = value;
  resourceVisible.value = true;
}
defineExpose({ openResource });
</script>

<template>
  <div class="auth-page">
    <a class="skip-link" href="#auth-content">{{ t('app.skipToContent') }}</a>
    <header class="auth-header">
      <BrandMark :label="t('app.name')" />
      <nav class="auth-header__actions" :aria-label="t('auth.accessOptions')">
        <button
          class="auth-language"
          type="button"
          :aria-label="t('app.languageLabel')"
          @click="setLocale(locale === 'en_US' ? 'es_419' : 'en_US')"
        >
          <i class="pi pi-globe" aria-hidden="true" /><span>{{ t('auth.localeName') }}</span>
        </button>
        <button class="auth-resource" type="button" @click="openResource('help')">
          {{ t('auth.help') }}
        </button>
      </nav>
    </header>
    <main id="auth-content" class="auth-layout" tabindex="-1">
      <AuthStory />
      <section class="auth-form-panel" aria-labelledby="auth-title"><slot /></section>
    </main>
    <footer class="auth-footer">
      <p>{{ t('auth.copyright', { year: 2026 }) }}</p>
      <nav :aria-label="t('auth.resources')">
        <button class="auth-resource" type="button" @click="openResource('help')">
          {{ t('auth.help') }}
        </button>
        <button class="auth-resource" type="button" @click="openResource('terms')">
          {{ t('auth.terms') }}
        </button>
        <span aria-disabled="true" :title="t('auth.supportPending')">{{ t('auth.support') }}</span>
      </nav>
    </footer>
    <Dialog
      v-model:visible="resourceVisible"
      modal
      class="auth-resource-dialog"
      :header="t('auth.' + resource)"
      :close-button-props="{ 'aria-label': t('auth.close') }"
    >
      <template v-if="resource === 'help'">
        <p>{{ t('auth.helpDescription') }}</p>
        <p>{{ t('auth.helpRecovery') }}</p>
      </template>
      <template v-else>
        <p>{{ t('auth.termsPending') }}</p>
        <a
          class="auth-text-link"
          href="https://github.com/UPC-X/report-UPC/blob/develop/img/web-mockups/W-17-desktop.png"
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('auth.designReference') }}</a
        >
      </template>
    </Dialog>
  </div>
</template>
