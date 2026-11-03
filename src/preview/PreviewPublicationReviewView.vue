<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import PreviewLayout from './PreviewLayout.vue';
import ListingDetailContent from '@/components/catalog/ListingDetailContent.vue';
import SellerResult from '@/components/listings/SellerResult.vue';
import { sellerSession, sellerPersona } from '@/mocks/sellerSession';
import { validateDraft } from '@/features/listings/validation';
import { useSellerPresentation } from './useSellerPresentation';
import { installPreviewMessages } from './messages';
import { installSellerMessages } from './sellerMessages';
import './seller.css';
installPreviewMessages();
installSellerMessages();
const { t, locale } = useI18n();
const router = useRouter();
const { draft } = sellerSession;
const { listing, details, price, conditionLabel, availabilityLabel } = useSellerPresentation(draft);
const success = ref(false);
const error = ref(false);
onMounted(() => {
  if (Object.keys(validateDraft(draft.value, true)).length) {
    sellerSession.step.value = Object.keys(validateDraft(draft.value)).length ? 1 : 2;
    void router.replace({ name: 'preview-publication' });
  }
});
watch(
  [locale, success],
  () => {
    document.title = t('seller.reviewDocument');
    void nextTick(() => document.getElementById('preview-title')?.focus({ preventScroll: true }));
  },
  { immediate: true },
);
function edit() {
  sellerSession.step.value = 1;
  void router.push({ name: 'preview-publication' });
}
function publish() {
  try {
    sellerSession.save();
    success.value = true;
  } catch {
    error.value = true;
  }
}
</script>
<template>
  <PreviewLayout :persona="sellerPersona">
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'preview-publication' }">{{ t('seller.publish') }}</RouterLink
      ><span aria-hidden="true">/</span>{{ t('seller.steps.review') }}
    </p>
    <SellerResult
      v-if="success"
      :title="
        t(
          'seller.' +
            (draft.availability === 'continuous' ? 'publishedContinuousTitle' : 'publishedTitle'),
        )
      "
      :description="
        t(
          'seller.' +
            (draft.availability === 'continuous'
              ? 'publishedContinuousDescription'
              : 'publishedDescription'),
          { title: draft.title },
        )
      "
      ><RouterLink class="preview-link-button" :to="{ name: 'preview-own-listing' }">{{
        t('seller.viewOwn')
      }}</RouterLink></SellerResult
    >
    <template v-else>
      <section class="preview-heading">
        <h1 id="preview-title" tabindex="-1">{{ t('seller.previewTitle') }}</h1>
        <p>{{ t('seller.previewIntro') }}</p>
      </section>
      <ListingDetailContent
        :listing="listing"
        :details="details"
        :price="price"
        :condition-label="conditionLabel"
        :availability-label="availabilityLabel"
        :profile-enabled="false"
      >
        <template #badges
          ><span v-if="draft.availability === 'continuous'" class="preview-trust-badge">{{
            t('seller.availability.continuous')
          }}</span></template
        >
        <template #actions
          ><div class="preview-detail-actions seller-review-actions">
            <Button :label="t('seller.publish')" icon="pi pi-check" @click="publish" /><Button
              severity="secondary"
              :label="t('seller.editAgain')"
              @click="edit"
            />
          </div>
          <p v-if="error" class="seller-field-error" role="alert">
            {{ t('seller.actionError') }}
          </p></template
        >
      </ListingDetailContent>
    </template>
  </PreviewLayout>
</template>
