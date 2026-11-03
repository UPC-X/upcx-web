<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import CatalogCard from '@/components/catalog/CatalogCard.vue';
import { previewSession } from '@/mocks/previewSession';
import PreviewLayout from './PreviewLayout.vue';
import { usePreviewCatalog } from './usePreviewCatalog';
import { installPreviewMessages } from './messages';
import { installSavedDetailMessages } from './savedDetailMessages';

installPreviewMessages();
installSavedDetailMessages();
const { t, locale } = useI18n();
const { listings, loading, loadError, saveError, load } = usePreviewCatalog();
const saved = computed(() => listings.value.filter((item) => item.saved));
const busy = ref(false);
const actionError = ref(false);
const { lastRemoved } = previewSession;
watch(
  locale,
  () => {
    document.title = t('preview.savedPage.documentTitle');
  },
  { immediate: true },
);
async function remove(id: string) {
  if (busy.value) return;
  busy.value = true;
  actionError.value = false;
  try {
    await previewSession.remove(id);
    busy.value = false;
    await nextTick();
    document.getElementById('preview-undo')?.focus({ preventScroll: true });
  } catch {
    actionError.value = true;
  } finally {
    busy.value = false;
  }
}
async function undo() {
  if (busy.value) return;
  busy.value = true;
  actionError.value = false;
  try {
    await previewSession.undo();
    await nextTick();
    document.getElementById('preview-title')?.focus({ preventScroll: true });
  } catch {
    actionError.value = true;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <PreviewLayout>
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'preview-catalog' }">{{ t('preview.marketplace') }}</RouterLink
      ><span aria-hidden="true">/</span>{{ t('preview.saved') }}
    </p>
    <section class="preview-heading" aria-labelledby="preview-title">
      <p class="preview-eyebrow">{{ t('preview.savedPage.eyebrow') }}</p>
      <h1 id="preview-title" tabindex="-1">{{ t('preview.savedPage.title') }}</h1>
      <p>{{ t('preview.savedPage.intro') }}</p>
    </section>
    <section class="preview-saved-content" :aria-label="t('preview.saved')" :aria-busy="loading">
      <div v-if="loadError" class="preview-empty" role="alert">
        <h2>{{ t('preview.loadError') }}</h2>
        <Button :label="t('preview.retry')" @click="load(locale as 'es_419' | 'en_US')" />
      </div>
      <div v-else-if="saved.length" class="preview-card-grid preview-saved-grid">
        <CatalogCard
          v-for="listing in saved"
          :key="listing.id"
          variant="saved"
          :listing="listing"
          :saving="busy"
          :to="{ name: 'preview-detail', params: { id: listing.id } }"
          @save="remove(listing.id)"
        />
      </div>
      <div v-else-if="!loading" class="preview-empty preview-saved-empty">
        <i class="pi pi-heart" aria-hidden="true" />
        <h2>{{ t('preview.savedPage.emptyTitle') }}</h2>
        <p>{{ t('preview.savedPage.emptyDescription') }}</p>
        <RouterLink class="preview-link-button" :to="{ name: 'preview-catalog' }">{{
          t('preview.savedPage.explore')
        }}</RouterLink>
      </div>
      <p v-else role="status">{{ t('preview.loading') }}</p>
      <div v-if="lastRemoved" class="preview-undo" role="status">
        <span>{{ t('preview.savedPage.removed') }}</span
        ><button id="preview-undo" type="button" :disabled="busy" @click="undo">
          {{ t('preview.savedPage.undo') }}
        </button>
      </div>
      <div v-else-if="saved.length" class="preview-saved-actions">
        <Button
          severity="secondary"
          icon="pi pi-heart"
          :label="t('preview.savedPage.remove', { title: saved[0]!.title })"
          :disabled="busy"
          @click="remove(saved[0]!.id)"
        />
      </div>
      <p v-if="actionError || saveError" role="alert" class="preview-range-error">
        {{ t('preview.saveError') }}
      </p>
    </section>
  </PreviewLayout>
</template>
