import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import 'primeicons/primeicons.css';
import '@/assets/styles/tokens.css';
import '@/assets/styles/main.css';
import '@/assets/styles/auth.css';

import { createApp, watch } from 'vue';
import PrimeVue from 'primevue/config';

import App from '@/App.vue';
import { i18n } from '@/i18n';
import { upcxTheme } from '@/plugins/primevue';
import { applyPrimeLocale } from '@/plugins/primevueLocale';
import { router } from '@/router';

const app = createApp(App)
  .use(router)
  .use(i18n)
  .use(PrimeVue, {
    theme: {
      preset: upcxTheme,
      options: {
        darkModeSelector: false,
        cssLayer: {
          name: 'primevue',
          order: 'reset, primevue, app',
        },
      },
    },
    ripple: true,
  });

watch(
  i18n.global.locale,
  (locale) => applyPrimeLocale(app.config.globalProperties.$primevue.config, locale),
  { immediate: true },
);

app.mount('#app');
