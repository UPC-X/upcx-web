<script setup lang="ts">
import Button from 'primevue/button';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

import BrandMark from '@/components/common/BrandMark.vue';
import { setLocale, type AppLocale } from '@/i18n';

const { locale, t } = useI18n();
const nextLocale = computed<AppLocale>(() => (locale.value === 'en_US' ? 'es_419' : 'en_US'));

function toggleLocale() {
  setLocale(nextLocale.value);
}
</script>

<template>
  <a class="skip-link" href="#main-content">{{ t('app.skipToContent') }}</a>
  <header class="app-header">
    <div class="app-header__content">
      <BrandMark :label="t('app.name')" />
      <Button
        :label="t('app.language')"
        :aria-label="t('app.languageLabel')"
        icon="pi pi-language"
        severity="secondary"
        text
        @click="toggleLocale"
      />
    </div>
  </header>

  <main id="main-content" class="app-main" tabindex="-1">
    <slot />
  </main>

  <footer class="app-footer">
    <span>{{ t('app.name') }}</span>
    <span>{{ t('app.footer') }}</span>
  </footer>
</template>
