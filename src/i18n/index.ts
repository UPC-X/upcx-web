import { watch } from 'vue';
import { createI18n } from 'vue-i18n';
import es419 from '@/i18n/locales/es-419';

export type AppLocale = 'es_419' | 'en_US';
type LegacyLocale = 'es-419' | 'en';

function getInitialLocale(): AppLocale {
  try {
    const saved = localStorage.getItem('upcx-locale');
    return saved === 'en' || saved === 'en_US' ? 'en_US' : 'es_419';
  } catch {
    return 'es_419';
  }
}

export const i18n = createI18n({
  legacy: false,
  locale: getInitialLocale(),
  fallbackLocale: 'es_419',
  messages: { es_419: es419, en_US: {} },
});

watch(
  i18n.global.locale,
  (locale) => {
    document.documentElement.lang = locale === 'en_US' ? 'en' : 'es-419';
  },
  { immediate: true },
);

/** Language tag the API understands. Spanish stays the app default. */
export function acceptLanguage() {
  return i18n.global.locale.value === 'en_US' ? 'en-US' : 'es-419';
}

let english: Promise<void> | undefined;
export async function ensureLocale(locale: string) {
  if (locale !== 'en_US') return;
  english ??= import('./locales/en')
    .then(({ default: messages }) => {
      // Preserve area messages already installed by a route.
      i18n.global.mergeLocaleMessage('en_US', messages);
    })
    .catch((error: unknown) => {
      english = undefined;
      throw error;
    });
  await english;
}
let languageChange = 0;
export async function setLocale(locale: AppLocale | LegacyLocale) {
  const change = ++languageChange;
  const next: AppLocale = locale === 'en' || locale === 'en_US' ? 'en_US' : 'es_419';
  let previousPreference: string | null = null;
  try {
    previousPreference = localStorage.getItem('upcx-locale');
    // Persist intent before the download, so an immediate reload still opens the chosen language.
    localStorage.setItem('upcx-locale', next);
  } catch {
    /* Locale remains usable when storage is blocked. */
  }
  try {
    await ensureLocale(next);
  } catch {
    if (change === languageChange) {
      try {
        if (previousPreference === null) localStorage.removeItem('upcx-locale');
        else localStorage.setItem('upcx-locale', previousPreference);
      } catch {
        /* Keep the current readable language when storage is blocked. */
      }
    }
    return;
  }
  if (change !== languageChange) return;
  i18n.global.locale.value = next;
}
