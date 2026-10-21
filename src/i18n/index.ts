import { watch } from 'vue';
import { createI18n } from 'vue-i18n';
import en from '@/i18n/locales/en';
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
  messages: { es_419: es419, en_US: en },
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

export function setLocale(locale: AppLocale | LegacyLocale) {
  const next: AppLocale = locale === 'en' || locale === 'en_US' ? 'en_US' : 'es_419';
  i18n.global.locale.value = next;
  try {
    localStorage.setItem('upcx-locale', next);
  } catch {
    /* Locale remains usable when storage is blocked. */
  }
}
