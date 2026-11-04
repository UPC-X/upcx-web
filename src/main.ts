import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@/assets/styles/icons.css';
import '@/assets/styles/tokens.css';
// Declares the order of the layers, so it must come before any stylesheet that uses one.
import '@/assets/styles/main.css';
import '@/assets/styles/controls.css';
import '@/assets/styles/auth.css';

import { createApp } from 'vue';

import App from '@/App.vue';
import { i18n, ensureLocale } from '@/i18n';
import { router } from '@/router';

async function start() {
  try {
    await ensureLocale(i18n.global.locale.value);
  } catch {
    i18n.global.locale.value = 'es_419';
  }
  createApp(App).use(router).use(i18n).mount('#app');
}
void start();
