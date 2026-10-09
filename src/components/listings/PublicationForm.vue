<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import { productionCategories } from '@/mappers/marketplace';
import { campuses, categories } from '@/features/catalog/types';
import type { DraftErrors, ListingDraft } from '@/features/listings/types';
import PublicationSteps from './PublicationSteps.vue';
const draft = defineModel<ListingDraft>({ required: true });
const props = defineProps<{
  errors: DraftErrors;
  editing: boolean;
  production?: boolean;
  busy?: boolean;
}>();
defineEmits<{ submit: []; cancel: [] }>();
const { t } = useI18n();
function attrs(key: keyof ListingDraft) {
  return {
    id: 'seller-' + key,
    'aria-invalid': !!props.errors[key],
    'aria-describedby': props.errors[key]
      ? 'seller-error-' + key
      : key === 'price'
        ? 'seller-price-help'
        : undefined,
  };
}
</script>
<template>
  <form class="seller-panel" :aria-busy="busy" novalidate @submit.prevent="$emit('submit')">
    <PublicationSteps :step="1" />
    <h2>{{ t('seller.' + (editing ? 'update' : 'information')) }}</h2>
    <aside v-if="Object.keys(errors).length" class="seller-error" role="alert">
      <i class="pi pi-exclamation-triangle" aria-hidden="true" />
      <div>
        <strong>{{ t('seller.validationTitle') }}</strong>
        <p>{{ t('seller.validationDescription') }}</p>
      </div>
    </aside>
    <fieldset class="seller-fields" :disabled="busy" style="border: 0; padding: 0; margin: 0">
      <div class="seller-field seller-field--wide">
        <label for="seller-title">{{ t('seller.titleField') }}</label
        ><input
          v-bind="attrs('title')"
          v-model="draft.title"
          type="text"
          :maxlength="production ? 100 : undefined"
          required
        />
        <p v-if="errors.title" id="seller-error-title" class="seller-field-error">
          {{ t('seller.errors.' + errors.title) }}
        </p>
      </div>
      <div v-if="!production" class="seller-field">
        <label for="seller-offerType">{{ t('preview.offerType') }}</label
        ><select v-bind="attrs('offerType')" v-model="draft.offerType">
          <option v-for="key in ['product', 'service', 'tutoring']" :key="key" :value="key">
            {{ t('seller.offer.' + key) }}
          </option>
        </select>
        <p v-if="errors.offerType" id="seller-error-offerType" class="seller-field-error">
          {{ t('seller.errors.' + errors.offerType) }}
        </p>
      </div>
      <div class="seller-field">
        <label for="seller-category">{{ t('preview.category') }}</label
        ><select v-bind="attrs('category')" v-model="draft.category" required>
          <option value="">{{ t('seller.select') }}</option>
          <option
            v-for="key in production ? productionCategories : categories"
            :key="key"
            :value="key"
          >
            {{ t('preview.categories.' + key) }}
          </option>
        </select>
        <p v-if="errors.category" id="seller-error-category" class="seller-field-error">
          {{ t('seller.errors.' + errors.category) }}
        </p>
      </div>
      <div class="seller-field">
        <label for="seller-price">{{ t('seller.price') }}</label
        ><input
          v-bind="attrs('price')"
          v-model="draft.price"
          type="number"
          :min="production ? 0.01 : 0"
          :max="production ? 99999999.99 : undefined"
          step="0.01"
          inputmode="decimal"
          required
        />
        <p v-if="errors.price" id="seller-error-price" class="seller-field-error">
          {{ t('seller.errors.' + errors.price) }}
        </p>
        <p v-else id="seller-price-help" class="seller-field-help">{{ t('seller.payment') }}</p>
      </div>
      <div class="seller-field">
        <label for="seller-condition">{{ t('preview.condition') }}</label
        ><select
          v-if="draft.offerType === 'product'"
          v-bind="attrs('condition')"
          v-model="draft.condition"
          required
        >
          <option value="">{{ t('seller.select') }}</option>
          <option
            v-for="key in production ? ['new', 'used'] : ['likeNew', 'new', 'used']"
            :key="key"
            :value="key"
          >
            {{ t('preview.conditions.' + key) }}
          </option></select
        ><input
          v-else
          id="seller-condition"
          :value="t('seller.noCondition.' + draft.offerType)"
          readonly
        />
        <p v-if="errors.condition" id="seller-error-condition" class="seller-field-error">
          {{ t('seller.errors.' + errors.condition) }}
        </p>
      </div>
      <div class="seller-field">
        <label for="seller-campus">{{ t('preview.detail.deliveryCampus') }}</label
        ><select v-bind="attrs('campus')" v-model="draft.campus" required>
          <option value="">{{ t('seller.selectCampus') }}</option>
          <option v-for="key in campuses" :key="key" :value="key">{{ key }}</option>
        </select>
        <p v-if="errors.campus" id="seller-error-campus" class="seller-field-error">
          {{ t('seller.errors.' + errors.campus) }}
        </p>
      </div>
      <div v-if="!production" class="seller-field">
        <label for="seller-availability">{{ t('preview.detail.availability') }}</label
        ><select v-bind="attrs('availability')" v-model="draft.availability">
          <option v-for="key in ['single', 'continuous']" :key="key" :value="key">
            {{ t('seller.availability.' + key) }}
          </option>
        </select>
        <p v-if="errors.availability" id="seller-error-availability" class="seller-field-error">
          {{ t('seller.errors.' + errors.availability) }}
        </p>
      </div>
      <div class="seller-field seller-field--wide">
        <label for="seller-description">{{ t('seller.description') }}</label
        ><textarea
          v-bind="attrs('description')"
          v-model="draft.description"
          rows="4"
          :maxlength="production ? 2000 : undefined"
          required
        />
        <p v-if="errors.description" id="seller-error-description" class="seller-field-error">
          {{ t('seller.errors.' + errors.description) }}
        </p>
      </div>
    </fieldset>
    <aside v-if="!production && draft.availability === 'continuous'" class="preview-safety">
      <i class="pi pi-shield" aria-hidden="true" />
      <div>
        <strong>{{ t('seller.recurringTitle') }}</strong>
        <p>{{ t('seller.recurring') }}</p>
      </div>
    </aside>
    <div class="seller-form-actions">
      <Button
        type="button"
        :disabled="busy"
        severity="secondary"
        :label="t('seller.cancel')"
        @click="$emit('cancel')"
      /><Button
        type="submit"
        :disabled="busy"
        :loading="busy"
        icon="pi pi-arrow-right"
        :label="t('seller.' + (editing ? 'saveChanges' : 'continue'))"
      />
    </div>
  </form>
</template>
