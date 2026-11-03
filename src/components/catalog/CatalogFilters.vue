<script setup lang="ts">
import Button from '@/components/ui/Button.vue';
import { computed, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { productionCategories } from '@/mappers/marketplace';
import {
  campuses,
  categories,
  type CatalogFilters,
  type CatalogSort,
} from '@/features/catalog/types';
const props = defineProps<{ idPrefix: string; invalidRange: boolean; production?: boolean }>();
const model = defineModel<CatalogFilters>({ required: true });
const emit = defineEmits<{ apply: []; clear: [] }>();
const { t } = useI18n();
const sortKeys: CatalogSort[] = ['recent', 'priceLow', 'priceHigh'];
const selectedCategory = computed({
  get: () => model.value.categories[0] ?? '',
  set: (value) => {
    model.value.categories = value ? [value] : [];
  },
});
async function apply() {
  emit('apply');
  await nextTick();
  if (props.invalidRange) document.getElementById(props.idPrefix + '-min')?.focus();
}
</script>

<template>
  <form class="preview-filters" novalidate @submit.prevent="apply">
    <h2>{{ t('preview.filterTitle') }}<i class="pi pi-sliders-h" aria-hidden="true" /></h2>
    <div class="preview-filter-field">
      <label :for="idPrefix + '-campus'">{{ t('preview.campus') }}</label>
      <select :id="idPrefix + '-campus'" v-model="model.campus">
        <option value="">{{ t('preview.allCampuses') }}</option>
        <option v-for="campus in campuses" :key="campus" :value="campus">{{ campus }}</option>
      </select>
    </div>
    <div v-if="production" class="preview-filter-field">
      <label :for="idPrefix + '-category'">{{ t('preview.category') }}</label>
      <select :id="idPrefix + '-category'" v-model="selectedCategory">
        <option value="">{{ t('preview.all') }}</option>
        <option v-for="key in productionCategories" :key="key" :value="key">
          {{ t('preview.categories.' + key) }}
        </option>
      </select>
    </div>
    <fieldset v-else>
      <legend>{{ t('preview.category') }}</legend>
      <label v-for="category in categories" :key="category" class="preview-checkbox"
        ><input v-model="model.categories" type="checkbox" :value="category" />{{
          t('preview.categories.' + category)
        }}</label
      >
    </fieldset>
    <div class="preview-filter-field">
      <label :for="idPrefix + '-offer'">{{ t('preview.offerType') }}</label>
      <select :id="idPrefix + '-offer'" v-model="model.offerType">
        <option value="">{{ t('preview.all') }}</option>
        <option v-for="offer in ['product', 'service', 'tutoring']" :key="offer" :value="offer">
          {{ t('preview.offers.' + offer) }}
        </option>
      </select>
    </div>
    <div class="preview-filter-field">
      <label :for="idPrefix + '-condition'">{{ t('preview.condition') }}</label>
      <select :id="idPrefix + '-condition'" v-model="model.condition">
        <option value="">{{ t('preview.allConditions') }}</option>
        <option v-for="condition in ['likeNew', 'new', 'used']" :key="condition" :value="condition">
          {{ t('preview.conditions.' + condition) }}
        </option>
      </select>
    </div>
    <div class="preview-price-range">
      <div class="preview-filter-field">
        <label :for="idPrefix + '-min'">{{ t('preview.minPrice') }}</label
        ><input
          :id="idPrefix + '-min'"
          v-model="model.minPrice"
          type="number"
          min="0"
          step="0.01"
          :aria-invalid="invalidRange || undefined"
          :aria-describedby="invalidRange ? idPrefix + '-range-error' : undefined"
        />
      </div>
      <div class="preview-filter-field">
        <label :for="idPrefix + '-max'">{{ t('preview.maxPrice') }}</label
        ><input
          :id="idPrefix + '-max'"
          v-model="model.maxPrice"
          type="number"
          min="0"
          step="0.01"
          :aria-invalid="invalidRange || undefined"
          :aria-describedby="invalidRange ? idPrefix + '-range-error' : undefined"
        />
      </div>
    </div>
    <div v-if="production" class="preview-filter-field">
      <label :for="idPrefix + '-sort'">{{ t('preview.sort') }}</label>
      <select :id="idPrefix + '-sort'" v-model="model.sort">
        <option v-for="key in sortKeys" :key="key" :value="key">
          {{ t('preview.sorting.' + key) }}
        </option>
      </select>
    </div>
    <p v-if="invalidRange" :id="idPrefix + '-range-error'" class="preview-range-error" role="alert">
      {{ t('preview.rangeError') }}
    </p>
    <Button type="submit" icon="pi pi-sliders-h" :label="t('preview.applyFilters')" />
    <button class="preview-clear" type="button" @click="emit('clear')">
      {{ t('preview.clearFilters') }}
    </button>
  </form>
</template>
