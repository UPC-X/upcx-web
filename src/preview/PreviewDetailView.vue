<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import Dialog from '@/components/ui/Dialog.vue';
import type { AppLocale } from '@/i18n';
import { getMockListingDetails } from '@/mocks/listingDetails';
import ListingDetailContent from '@/components/catalog/ListingDetailContent.vue';
import PreviewLayout from './PreviewLayout.vue';
import PreviewSellerProfile from './PreviewSellerProfile.vue';
import { usePreviewCatalog } from './usePreviewCatalog';
import { installPreviewMessages } from './messages';
import { installSavedDetailMessages } from './savedDetailMessages';
installPreviewMessages();
installSavedDetailMessages();
const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const { listings, loading, loadError, saveError, savingIds, toggleSaved, load } =
  usePreviewCatalog();
const listing = computed(() =>
  listings.value.find((item) => item.id === (route.params.id || 'mock-calculator')),
);
const details = computed(() =>
  listing.value ? getMockListingDetails(listing.value, locale.value as AppLocale) : null,
);
const contactVisible = ref(false);
const showProfile = computed(() => route.query.perfil === '1' && !!details.value);
const price = computed(() =>
  new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(listing.value?.price ?? 0),
);
const breadcrumb = computed(() =>
  showProfile.value
    ? 'preview.sellerProfile.breadcrumb'
    : !listing.value
      ? 'preview.detail.removedBreadcrumb'
      : listing.value.status === 'reserved'
        ? 'preview.detail.reservedBreadcrumb'
        : 'preview.detail.breadcrumb',
);
watch(
  [locale, () => route.params.id, showProfile],
  () => {
    document.title = t('preview.detail.documentTitle');
    contactVisible.value = false;
    void nextTick(() => document.getElementById('preview-title')?.focus({ preventScroll: true }));
  },
  { immediate: true },
);
function profile(visible: boolean) {
  void router.push({
    name: 'preview-detail',
    params: { id: listing.value?.id },
    query: visible ? { perfil: '1' } : {},
  });
}
function restoreContactFocus() {
  document.getElementById('preview-contact')?.focus({ preventScroll: true });
}
</script>
<template>
  <PreviewLayout>
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'preview-catalog' }">{{ t('preview.marketplace') }}</RouterLink
      ><span aria-hidden="true">/</span>{{ t(breadcrumb) }}
    </p>
    <div v-if="loadError" class="preview-empty" role="alert">
      <h1 id="preview-title" tabindex="-1">{{ t('preview.loadError') }}</h1>
      <Button :label="t('preview.retry')" @click="load(locale as AppLocale)" />
    </div>
    <p v-else-if="loading && !listing" role="status">{{ t('preview.loading') }}</p>
    <PreviewSellerProfile
      v-else-if="showProfile && listing && details"
      :listing="listing"
      :details="details"
      :price="price"
      @back="profile(false)"
    />
    <template v-else-if="listing && details">
      <section class="preview-heading" aria-labelledby="preview-title">
        <p class="preview-eyebrow">{{ t('preview.detail.eyebrow') }}</p>
        <h1 id="preview-title" tabindex="-1">{{ t('preview.detail.title') }}</h1>
      </section>
      <ListingDetailContent
        :listing="listing"
        :details="details"
        :price="price"
        @profile="profile(true)"
      >
        <template #about-actions
          ><button class="preview-text-action" type="button" disabled :title="t('preview.pending')">
            {{ t('preview.detail.report') }}
          </button></template
        >
        <template #actions>
          <div class="preview-detail-actions">
            <Button
              v-if="listing.status === 'reserved'"
              class="preview-contact-unavailable"
              :label="t('preview.detail.unavailableContact')"
              disabled
            /><template v-else
              ><Button
                id="preview-contact"
                icon="pi pi-comment"
                :label="t('preview.detail.contact', { name: details.seller.firstName })"
                @click="contactVisible = true" /><Button
                severity="secondary"
                :icon="listing.saved ? 'pi pi-heart-fill' : 'pi pi-heart'"
                :label="t('preview.detail.' + (listing.saved ? 'unsave' : 'save'))"
                :aria-pressed="listing.saved"
                :disabled="savingIds.has(listing.id)"
                @click="toggleSaved(listing.id)"
            /></template>
          </div>
          <p v-if="saveError" class="preview-range-error" role="alert">
            {{ t('preview.saveError') }}
          </p>
        </template>
      </ListingDetailContent>
      <Dialog
        v-model:visible="contactVisible"
        modal
        class="preview-contact-dialog"
        :header="t('preview.detail.contactTitle')"
        :close-button-props="{ 'aria-label': t('preview.close') }"
        @after-hide="restoreContactFocus"
        ><p>{{ t('preview.detail.contactDescription', { name: details.seller.firstName }) }}</p>
        <template #footer
          ><Button :label="t('preview.close')" @click="contactVisible = false" /></template
      ></Dialog>
    </template>
    <section v-else class="preview-empty preview-removed">
      <i class="pi pi-shopping-bag" aria-hidden="true" />
      <h1 id="preview-title" tabindex="-1">{{ t('preview.detail.removedTitle') }}</h1>
      <p>{{ t('preview.detail.removedDescription') }}</p>
      <RouterLink class="preview-link-button" :to="{ name: 'preview-catalog' }">{{
        t('preview.savedPage.explore')
      }}</RouterLink>
    </section>
  </PreviewLayout>
</template>
