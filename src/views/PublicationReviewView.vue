<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import AppShell from '@/layouts/AppShell.vue';
import ListingDetailContent from '@/components/catalog/ListingDetailContent.vue';
import PublicationSteps from '@/components/listings/PublicationSteps.vue';
import {
  confirmPublication,
  publicationStep,
  validatePublication,
  publishing,
  editingListingId,
} from '@/features/listings/publicationState';
import { usePublicationPresentation } from '@/features/listings/usePublicationPresentation';
import { ApiError } from '@/services/apiClient';
const { t } = useI18n(),
  router = useRouter(),
  error = ref('');
const { listing, details, price } = usePublicationPresentation();
onMounted(() => {
  if (Object.keys(validatePublication(undefined, true)).length)
    void router.replace({ name: 'publication' });
});
async function publish() {
  if (publishing.value) return;
  error.value = '';
  try {
    const result = await confirmPublication();
    if (result) await router.replace({ name: 'own-listing', params: { id: result.id } });
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('market.error');
  }
}
async function edit() {
  publicationStep.value = 1;
  await router.push({ name: 'publication' });
}
</script>
<template>
  <AppShell
    ><p class="preview-breadcrumb">{{ t('seller.publish') }} / {{ t('seller.steps.review') }}</p>
    <section class="preview-heading">
      <h1 id="page-title" tabindex="-1">{{ t('seller.previewTitle') }}</h1>
      <p>{{ t('seller.previewIntro') }}</p>
    </section>
    <PublicationSteps :step="3" />
    <p v-if="error" class="seller-field-error" role="alert">{{ error }}</p>
    <ListingDetailContent
      production
      :status-label="t('market.draft')"
      :listing="listing"
      :details="details"
      :price="price"
      :profile-enabled="false"
      ><template #actions
        ><div class="preview-detail-actions seller-review-actions">
          <Button
            :label="t(editingListingId ? 'seller.saveChanges' : 'seller.publish')"
            icon="pi pi-check"
            :loading="publishing"
            :disabled="publishing"
            @click="publish"
          /><Button
            severity="secondary"
            :label="t('seller.editAgain')"
            :disabled="publishing"
            @click="edit"
          /></div></template></ListingDetailContent
  ></AppShell>
</template>
