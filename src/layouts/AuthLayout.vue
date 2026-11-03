<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { ref } from 'vue';
import Dialog from '@/components/ui/Dialog.vue';
import Button from '@/components/ui/Button.vue';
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
      :class="{ 'auth-terms-dialog': resource === 'terms' }"
      :header="t(resource === 'terms' ? 'auth.termsModalTitle' : 'auth.help')"
      :close-button-props="{ 'aria-label': t('auth.close') }"
    >
      <template v-if="resource === 'help'">
        <p>{{ t('auth.helpDescription') }}</p>
        <p>{{ t('auth.helpRecovery') }}</p>
      </template>
      <template v-else>
        <p>{{ t('auth.termsIntro') }}</p>
        <p>{{ t('auth.termsResponsibilities') }}</p>
        <p>{{ t('auth.termsOperation') }}</p>
        <p>{{ t('auth.termsConsultation') }}</p>
        <RouterLink
          class="auth-text-link"
          :to="{ name: 'terms' }"
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('auth.termsLink') }}</RouterLink
        >
      </template>
      <template v-if="resource === 'terms'" #footer>
        <Button type="button" :label="t('auth.close')" @click="resourceVisible = false" />
      </template>
    </Dialog>
  </div>
</template>

<style>
@layer app {
  .auth-resource-dialog.auth-terms-dialog {
    width: min(640px, calc(100vw - 40px));
    max-height: calc(100dvh - 40px);
    border-radius: 20px;
  }
  .auth-terms-dialog .p-dialog-header {
    padding: 24px 24px 16px;
  }
  .auth-terms-dialog .p-dialog-title {
    font-family: var(--upcx-font-display);
    font-size: 22px;
    line-height: 1.3;
  }
  .auth-terms-dialog .p-dialog-content {
    padding: 0 24px 24px;
  }
  .auth-terms-dialog .p-dialog-content p {
    font-size: 14px;
    line-height: 1.7;
  }
  .auth-terms-dialog .p-dialog-content a {
    display: inline-flex;
    align-items: center;
    min-height: 48px;
  }
  .auth-terms-dialog .p-dialog-footer {
    padding: 0 24px 24px;
  }
  .auth-terms-dialog .p-dialog-footer .p-button {
    min-height: 48px;
  }
  @media (max-width: 700px) {
    .auth-terms-dialog .p-dialog-title {
      font-size: 20px;
    }
    .auth-terms-dialog .p-dialog-header {
      padding: 20px 20px 16px;
    }
    .auth-terms-dialog .p-dialog-content {
      padding: 0 20px 20px;
    }
    .auth-terms-dialog .p-dialog-footer {
      padding: 0 20px 20px;
    }
    .auth-terms-dialog .p-dialog-content p {
      font-size: 13px;
    }
  }
}
</style>
