<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import InputText from '@/components/ui/InputText.vue';
import Dialog from '@/components/ui/Dialog.vue';
import AppShell from '@/layouts/AppShell.vue';
import CatalogFilters from '@/components/catalog/CatalogFilters.vue';
import CatalogCard from '@/components/catalog/CatalogCard.vue';
import { emptyFilters } from '@/features/catalog/types';
import { apiCategory, apiCondition, apiSort } from '@/mappers/marketplace';
import { currentStudent } from '@/services/authService';
import { analyticsService } from '@/services/analyticsService';
import { useMarketplace, type CollectionMode } from '@/features/catalog/useMarketplace';
const props = withDefaults(defineProps<{ mode?: CollectionMode }>(), { mode: 'catalog' });
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const sellerId = computed(() =>
  typeof route.query.seller_id === 'string' ? route.query.seller_id : '',
);
const query = ref(''),
  appliedQuery = ref(''),
  mobileFilters = ref(false);
const draft = reactive(emptyFilters()),
  applied = ref(emptyFilters());
const hasCatalogFilters = computed(() =>
  Boolean(
    appliedQuery.value ||
    sellerId.value ||
    applied.value.campus ||
    applied.value.categories.length ||
    applied.value.offerType ||
    applied.value.condition ||
    Number(applied.value.minPrice) > 0 ||
    applied.value.maxPrice !== '',
  ),
);
const invalidRange = computed(
  () => draft.maxPrice !== '' && Number(draft.minPrice) > Number(draft.maxPrice),
);
const {
  listings,
  loading,
  error,
  actionError,
  more,
  total,
  saving,
  removed,
  load,
  toggleSaved,
  undo,
} = useMarketplace(props.mode, () => ({
  q: appliedQuery.value,
  ...(sellerId.value ? { seller_id: sellerId.value } : {}),
  campus: applied.value.campus,
  category: applied.value.categories[0] ? apiCategory(applied.value.categories[0]) : '',
  type: applied.value.offerType,
  condition: apiCondition(applied.value.condition),
  min_price: applied.value.minPrice,
  max_price: applied.value.maxPrice,
  sort: apiSort(applied.value.sort),
}));
const title = computed(() =>
  props.mode === 'saved'
    ? t('preview.savedPage.title')
    : props.mode === 'own'
      ? t('market.own')
      : t('preview.title'),
);
/** A search the student asked for; only counts, never the text or the chosen values. */
async function measured() {
  await load();
  if (props.mode !== 'catalog' || error.value) return;
  await analyticsService.ensureLoaded();
  const filters = [
    applied.value.campus,
    applied.value.categories.length,
    applied.value.offerType,
    applied.value.condition,
    Number(applied.value.minPrice) > 0,
    applied.value.maxPrice !== '',
  ].filter(Boolean).length;
  analyticsService.track('search_completed', {
    filters,
    results: total.value ?? listings.value.length,
    has_query: Boolean(appliedQuery.value),
  });
}
function search() {
  appliedQuery.value = query.value.trim();
  void measured();
}
function apply() {
  if (invalidRange.value) return;
  applied.value = { ...draft, categories: [...draft.categories] };
  mobileFilters.value = false;
  void measured();
}
function clear() {
  Object.assign(draft, emptyFilters());
  applied.value = emptyFilters();
  query.value = '';
  appliedQuery.value = '';
  if (sellerId.value) void router.replace({ name: 'catalog' });
  else void load();
}
watch(sellerId, () => void load());
onMounted(() => void load());
</script>
<template>
  <AppShell>
    <p class="preview-breadcrumb">
      {{ t('preview.marketplace') }} / {{ props.mode === 'catalog' ? t('preview.home') : title }}
    </p>
    <section class="preview-heading" :class="{ 'marketplace-catalog-heading': mode === 'catalog' }">
      <p class="preview-eyebrow">{{ t('preview.eyebrow') }}</p>
      <h1 id="page-title" tabindex="-1">{{ title }}</h1>
      <p v-if="mode === 'catalog'">{{ t('preview.welcome', { name: currentStudent?.name }) }}</p>
      <p v-else-if="mode === 'saved'">{{ t('preview.savedPage.intro') }}</p>
    </section>
    <p v-if="mode === 'catalog' && sellerId" class="preview-safety">
      {{ t('market.sellerFilter') }}
      <RouterLink :to="{ name: 'catalog' }">{{ t('market.allSellers') }}</RouterLink>
    </p>
    <div :class="{ 'preview-catalog-layout': mode === 'catalog' }">
      <aside v-if="mode === 'catalog'" class="preview-desktop-filters">
        <CatalogFilters
          v-model="draft"
          production
          id-prefix="desktop"
          :invalid-range="invalidRange"
          @apply="apply"
          @clear="clear"
        />
      </aside>
      <section class="preview-catalog" :aria-busy="loading">
        <form
          v-if="mode === 'catalog'"
          class="preview-search"
          role="search"
          @submit.prevent="search"
        >
          <div class="preview-search__input">
            <i class="pi pi-search" aria-hidden="true" /><label
              class="preview-sr-only"
              for="catalog-search"
              >{{ t('preview.searchLabel') }}</label
            ><InputText
              id="catalog-search"
              v-model="query"
              type="search"
              :placeholder="t('market.searchPlaceholder')"
            />
          </div>
          <Button
            class="preview-mobile-filter-button"
            severity="secondary"
            :label="t('preview.filters')"
            @click="mobileFilters = true"
          /><Button type="submit" icon="pi pi-search" :label="t('preview.search')" />
        </form>
        <p v-if="actionError" class="seller-field-error" role="alert">{{ t('market.error') }}</p>
        <div v-if="mode === 'saved' && removed" class="preview-safety" role="status">
          <p>{{ t('preview.savedPage.removed') }}</p>
          <Button
            :label="t('preview.savedPage.undo')"
            :disabled="saving.has(removed.id)"
            @click="undo"
          />
        </div>
        <div v-if="error" class="preview-empty" role="alert">
          <h2>{{ t('market.loadError') }}</h2>
          <Button :label="t('market.retry')" @click="load()" />
        </div>
        <p v-if="loading" role="status">{{ t('market.loading') }}</p>
        <div v-if="!loading && !error && !listings.length" class="preview-empty">
          <h2>{{ mode === 'saved' ? t('preview.savedPage.emptyTitle') : t('market.empty') }}</h2>
          <p v-if="mode === 'saved'">{{ t('preview.savedPage.emptyDescription') }}</p>
          <Button
            v-if="mode === 'catalog' && hasCatalogFilters"
            :label="t('preview.clearFilters')"
            @click="clear"
          />
          <RouterLink
            v-else
            class="preview-link-button"
            :to="{ name: mode === 'saved' ? 'catalog' : 'publication' }"
            >{{
              mode === 'saved' ? t('preview.savedPage.explore') : t('seller.publish')
            }}</RouterLink
          >
        </div>
        <template v-if="listings.length"
          ><div class="preview-results-heading">
            <h2>{{ mode === 'catalog' ? t('preview.recent') : title }}</h2>
            <p role="status">{{ t('market.count', { count: total ?? listings.length }) }}</p>
          </div>
          <div class="preview-card-grid">
            <CatalogCard
              production
              v-for="item in listings"
              :key="item.id"
              :listing="item"
              :saving="loading || saving.has(item.id)"
              :hide-save="mode === 'own'"
              :variant="mode === 'saved' ? 'saved' : 'catalog'"
              :to="{ name: mode === 'own' ? 'own-listing' : 'listing', params: { id: item.id } }"
              @save="toggleSaved(item)"
            />
          </div>
          <Button v-if="more" :label="t('market.more')" :disabled="loading" @click="load(true)"
        /></template>
      </section>
    </div>
    <Dialog
      v-model:visible="mobileFilters"
      modal
      :header="t('preview.filters')"
      class="preview-filter-dialog"
      ><CatalogFilters
        v-model="draft"
        production
        id-prefix="mobile"
        :invalid-range="invalidRange"
        @apply="apply"
        @clear="clear"
    /></Dialog>
  </AppShell>
</template>

<style scoped>
@media (max-width: 700px) {
  .marketplace-catalog-heading {
    margin-top: 12px;
  }

  .marketplace-catalog-heading .preview-eyebrow {
    display: none;
  }

  .marketplace-catalog-heading h1 {
    margin-top: 0;
    font-size: 24px;
  }

  .marketplace-catalog-heading > p:last-child {
    margin-top: 8px;
  }

  .preview-catalog-layout {
    margin-top: 16px;
  }
}
</style>
