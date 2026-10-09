import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import 'primeicons/primeicons.css';
import '@/assets/styles/tokens.css';
import '@/assets/styles/main.css';
import '@/assets/styles/auth.css';

import { createApp } from 'vue';
import PrimeVue from 'primevue/config';

import App from '@/App.vue';
import { i18n } from '@/i18n';
import { upcxTheme } from '@/plugins/primevue';
import { router } from '@/router';

createApp(App)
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
  })
  .mount('#app');
