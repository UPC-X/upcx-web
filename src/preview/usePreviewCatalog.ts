import { watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AppLocale } from '@/i18n';
import { useCatalog } from '@/features/catalog/useCatalog';
import { previewSession } from '@/mocks/previewSession';

// Only the development preview wires a mock provider into the reusable catalog.
export function usePreviewCatalog() {
  const { locale } = useI18n();
  const catalog = useCatalog(previewSession.source);
  watch([locale, previewSession.revision], ([value]) => void catalog.load(value as AppLocale), {
    immediate: true,
  });
  return catalog;
}
