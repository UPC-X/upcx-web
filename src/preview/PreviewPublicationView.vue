<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import PreviewLayout from './PreviewLayout.vue';
import PublicationForm from '@/components/listings/PublicationForm.vue';
import PublicationPhotos from '@/components/listings/PublicationPhotos.vue';
import ListingReferenceCard from '@/components/catalog/ListingReferenceCard.vue';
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
const { draft, step, editing } = sellerSession;
const { listing, price } = useSellerPresentation(draft);
const attempted = ref(false);
const actionError = ref(false);
const errors = computed(() => (attempted.value ? validateDraft(draft.value) : {}));
const missingPhotos = ref(false);

watch(
  locale,
  () => {
    document.title = t('seller.publishDocument');
  },
  { immediate: true },
);
watch(
  step,
  () =>
    void nextTick(() => document.getElementById('preview-title')?.focus({ preventScroll: true })),
);
async function submit() {
  attempted.value = true;
  const invalid = validateDraft(draft.value);
  const first = (
    [
      'title',
      'offerType',
      'category',
      'price',
      'condition',
      'campus',
      'availability',
      'description',
    ] as const
  ).find((field) => invalid[field]);
  if (first) {
    await nextTick();
    document.getElementById('seller-' + first)?.focus();
    return;
  }
  if (editing.value && draft.value.photos.length) {
    try {
      sellerSession.save();
      await router.push({ name: 'preview-own-listing' });
    } catch {
      actionError.value = true;
    }
  } else step.value = 2;
}
function review() {
  missingPhotos.value = !draft.value.photos.length;
  if (missingPhotos.value) {
    document.getElementById('seller-photos')?.focus();
    return;
  }
  void router.push({ name: 'preview-publication-review' });
}
</script>
<template>
  <PreviewLayout :persona="sellerPersona">
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'preview-catalog' }">{{ t('preview.marketplace') }}</RouterLink
      ><span aria-hidden="true">/</span>{{ t('seller.' + (editing ? 'edit' : 'publish')) }}
    </p>
    <section class="preview-heading">
      <p class="preview-eyebrow">{{ t('seller.' + (editing ? 'edit' : 'publish')) }}</p>
      <h1 id="preview-title" tabindex="-1">{{ t('seller.' + (editing ? 'update' : 'title')) }}</h1>
      <p>{{ t('seller.intro') }}</p>
    </section>
    <p v-if="actionError" class="seller-field-error" role="alert">{{ t('seller.actionError') }}</p>
    <div class="seller-form-grid">
      <div>
        <PublicationForm
          v-if="step === 1"
          v-model="draft"
          :errors="errors"
          :editing="editing"
          @submit="submit"
          @cancel="router.push({ name: editing ? 'preview-own-listing' : 'preview-catalog' })"
        />
        <Button
          v-if="editing && step === 1"
          class="seller-edit-photos"
          severity="secondary"
          :label="t('seller.steps.photos')"
          @click="step = 2"
        />
        <PublicationPhotos
          v-if="step === 2"
          :photos="draft.photos"
          :missing="missingPhotos && !draft.photos.length"
          @add="sellerSession.addPhotos"
          @remove="sellerSession.removePhoto"
          @cover="sellerSession.setCover"
          @back="step = 1"
          @preview="review"
        />
      </div>
      <ListingReferenceCard
        :listing="listing"
        :price="price"
        :person-label="t('seller.draftAuthor')"
        person-name="Camila Rojas"
      />
    </div>
  </PreviewLayout>
</template>
