<script setup lang="ts">
import { nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { currentStudent } from '@/services/authService';
import { useRouter } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import PublicationForm from '@/components/listings/PublicationForm.vue';
import PublicationPhotos from '@/components/listings/PublicationPhotos.vue';
import ListingReferenceCard from '@/components/catalog/ListingReferenceCard.vue';
import {
  publicationDraft as draft,
  publicationStep as step,
  publicationFile,
  publicationImageId,
  editingListingId,
  publishing,
  selectPublicationFile,
  validatePublication,
  resetPublication,
} from '@/features/listings/publicationState';
import { usePublicationPresentation } from '@/features/listings/usePublicationPresentation';
import type { DraftErrors, ListingPhoto } from '@/features/listings/types';
const { t } = useI18n(),
  router = useRouter();
const errors = ref<DraftErrors>({});
const { listing, price } = usePublicationPresentation();
async function focusError() {
  await nextTick();
  document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
async function submit() {
  errors.value = validatePublication();
  if (Object.keys(errors.value).length) {
    await focusError();
    return;
  }
  step.value = 2;
}
async function preview() {
  errors.value = validatePublication(undefined, true);
  if (Object.keys(errors.value).length) {
    await focusError();
    return;
  }
  await router.push({ name: 'publication-review' });
}
function photos(items: ListingPhoto[]) {
  draft.value.photos = items.slice(0, 1);
}
function remove() {
  draft.value.photos = [];
  publicationFile.value = null;
  publicationImageId.value = '';
}
async function cancel() {
  const id = editingListingId.value;
  resetPublication();
  await router.push(id ? { name: 'own-listing', params: { id } } : { name: 'catalog' });
}
</script>
<template>
  <AppShell
    ><p class="preview-breadcrumb">{{ t('preview.marketplace') }} / {{ t('seller.publish') }}</p>
    <section class="preview-heading">
      <h1 id="page-title" tabindex="-1">
        {{ t(editingListingId ? 'market.edit' : 'seller.publish') }}
      </h1>
      <p>{{ t('market.oneImage') }}</p>
    </section>
    <div class="seller-form-grid">
      <PublicationForm
        v-if="step === 1"
        v-model="draft"
        production
        :errors="errors"
        :editing="!!editingListingId"
        :busy="publishing"
        @submit="submit"
        @cancel="cancel"
      /><PublicationPhotos
        v-else
        single
        :photos="draft.photos"
        :missing="!!errors.photos"
        @file="selectPublicationFile"
        @add="photos"
        @remove="remove"
        @cover="() => {}"
        @back="step = 1"
        @preview="preview"
      /><ListingReferenceCard
        v-if="draft.photos.length"
        :listing="listing"
        :price="price"
        :person-label="t('preview.detail.profile')"
        :person-name="currentStudent?.name ?? ''"
      />
    </div>
  </AppShell>
</template>
