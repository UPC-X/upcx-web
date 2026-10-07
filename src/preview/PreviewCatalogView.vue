<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Dialog from 'primevue/dialog';
import PreviewLayout from './PreviewLayout.vue';
import CatalogFilters from '@/components/catalog/CatalogFilters.vue';
import CatalogCard from '@/components/catalog/CatalogCard.vue';
import { useCatalog } from '@/features/catalog/useCatalog';
import type { AppLocale } from '@/i18n';
import { createMockCatalogSource, previewHeroImage, previewPersona } from '@/mocks/catalog';
import { installPreviewMessages } from './messages';
import './catalog.css';

installPreviewMessages();
const { t, locale } = useI18n();
const mobileFilters = ref(false);
const {
  visible,
  loading,
  loadError,
  saveError,
  query,
  draft,
  draftSort,
  sort,
  invalidRange,
  savingIds,
  load,
  search,
  applyFilters,
  clearFilters,
  toggleSaved,
} = useCatalog(createMockCatalogSource());
watch(
  locale,
  (value) => {
    void load(value as AppLocale);
    document.title = t('preview.documentTitle');
  },
  { immediate: true },
);
function applyMobileFilters() {
  if (applyFilters()) mobileFilters.value = false;
}
function restoreFilterFocus() {
  document.getElementById('preview-open-filters')?.focus({ preventScroll: true });
}
</script>

<template>
  <PreviewLayout>
    <p class="preview-breadcrumb">
      <span>{{ t('preview.marketplace') }}</span
      ><span aria-hidden="true">/</span>{{ t('preview.home') }}
    </p>
    <section class="preview-heading" aria-labelledby="preview-title">
      <p class="preview-eyebrow">{{ t('preview.eyebrow') }}</p>
      <h1 id="preview-title" tabindex="-1">{{ t('preview.title') }}</h1>
      <p>{{ t('preview.welcome', { name: previewPersona.name }) }}</p>
    </section>
    <div class="preview-catalog-layout">
      <aside class="preview-desktop-filters">
        <CatalogFilters
          v-model="draft"
          id-prefix="desktop"
          :invalid-range="invalidRange"
          @apply="applyFilters"
          @clear="clearFilters"
        />
      </aside>
      <section class="preview-catalog" :aria-label="t('preview.recent')" :aria-busy="loading">
        <form class="preview-search" role="search" @submit.prevent="search">
          <div class="preview-search__input">
            <i class="pi pi-search" aria-hidden="true" /><label
              class="preview-sr-only"
              for="preview-search"
              >{{ t('preview.searchLabel') }}</label
            ><InputText
              id="preview-search"
              v-model="query"
              :placeholder="t('preview.searchPlaceholder')"
              type="search"
            />
          </div>
          <Button
            id="preview-open-filters"
            class="preview-mobile-filter-button"
            type="button"
            severity="secondary"
            icon="pi pi-sliders-h"
            :label="t('preview.filters')"
            @click="mobileFilters = true"
          />
          <Button type="submit" icon="pi pi-search" :label="t('preview.search')" />
        </form>
        <div v-if="!loadError && (visible.length || loading)" class="preview-hero">
          <div>
            <p class="preview-eyebrow">{{ t('preview.heroEyebrow') }}</p>
            <h2>{{ t('preview.heroTitle') }}</h2>
            <p>{{ t('preview.heroDescription') }}</p>
          </div>
          <img :src="previewHeroImage" alt="" aria-hidden="true" />
        </div>
        <template v-if="!loadError && !loading && visible.length">
          <div class="preview-results-heading">
            <h2>{{ t('preview.recent') }}</h2>
            <p role="status">{{ t('preview.count', { count: visible.length }) }}</p>
          </div>
          <form class="preview-sort" @submit.prevent="sort = draftSort">
            <div class="preview-filter-field">
              <label for="preview-sort">{{ t('preview.sort') }}</label
              ><select id="preview-sort" v-model="draftSort">
                <option v-for="key in ['recent', 'priceLow', 'priceHigh']" :key="key" :value="key">
                  {{ t('preview.sorting.' + key) }}
                </option>
              </select>
            </div>
            <Button type="submit" severity="secondary" :label="t('preview.applySort')" />
          </form>
          <div class="preview-card-grid">
            <CatalogCard
              v-for="listing in visible"
              :key="listing.id"
              :listing="listing"
              :saving="savingIds.has(listing.id)"
              @save="toggleSaved(listing.id)"
            />
          </div>
          <p v-if="visible.some((item) => item.saved)" class="preview-local-note" role="status">
            {{ t('preview.localOnly') }}
          </p>
        </template>
        <p v-else-if="loading" class="preview-empty" role="status">{{ t('preview.loading') }}</p>
        <div v-else-if="loadError" class="preview-empty" role="alert">
          <i class="pi pi-exclamation-triangle" aria-hidden="true" />
          <h2>{{ t('preview.loadError') }}</h2>
          <Button :label="t('preview.retry')" @click="load(locale as AppLocale)" />
        </div>
        <div v-else class="preview-empty" role="status">
          <i class="pi pi-search" aria-hidden="true" />
          <h2>{{ t('preview.emptyTitle') }}</h2>
          <p>{{ t('preview.emptyDescription') }}</p>
          <Button icon="pi pi-refresh" :label="t('preview.clearFilters')" @click="clearFilters" />
        </div>
        <p v-if="saveError" class="preview-range-error" role="alert">
          {{ t('preview.saveError') }}
        </p>
        <aside class="preview-safety">
          <i class="pi pi-shield" aria-hidden="true" />
          <div>
            <strong>{{ t('preview.safetyTitle') }}</strong>
            <p>{{ t('preview.safety') }}</p>
          </div>
        </aside>
      </section>
    </div>
    <Dialog
      v-model:visible="mobileFilters"
      modal
      class="preview-filter-dialog"
      :header="t('preview.filterTitle')"
      :close-button-props="{ 'aria-label': t('preview.close') }"
      @after-hide="restoreFilterFocus"
      ><CatalogFilters
        v-model="draft"
        id-prefix="mobile"
        :invalid-range="invalidRange"
        @apply="applyMobileFilters"
        @clear="clearFilters"
    /></Dialog>
  </PreviewLayout>
</template>
