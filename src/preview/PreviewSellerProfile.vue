<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import type { CatalogListing, ListingDetails } from '@/features/catalog/types';
import ListingReferenceCard from '@/components/catalog/ListingReferenceCard.vue';
defineProps<{ listing: CatalogListing; details: ListingDetails; price: string }>();
defineEmits<{ back: [] }>();
const { t } = useI18n();
</script>
<template>
  <section class="preview-heading" aria-labelledby="preview-title">
    <p class="preview-eyebrow">{{ t('preview.sellerProfile.eyebrow') }}</p>
    <h1 id="preview-title" tabindex="-1">
      {{ t('preview.sellerProfile.title', { name: details.seller.firstName }) }}
    </h1>
    <p>{{ t('preview.sellerProfile.intro') }}</p>
  </section>
  <div class="preview-profile-grid">
    <section class="preview-profile-panel" :aria-label="details.seller.name">
      <div class="preview-profile-identity">
        <span class="preview-seller-avatar" aria-hidden="true">{{ details.seller.initials }}</span>
        <div>
          <h2>{{ details.seller.name }}</h2>
          <span v-if="listing.seller.verified" class="preview-trust-badge"
            ><i class="pi pi-shield" aria-hidden="true" />{{ t('preview.verified') }}</span
          >
          <p>{{ listing.campus }} · {{ t('preview.sellerProfile.seller') }}</p>
        </div>
      </div>
      <dl class="preview-profile-stats">
        <div>
          <dt>{{ t('preview.detail.reputation') }}</dt>
          <dd>{{ details.seller.rating }}</dd>
        </div>
        <div>
          <dt>{{ t('preview.sellerProfile.deliveries') }}</dt>
          <dd>{{ details.seller.deliveries }}</dd>
        </div>
        <div>
          <dt>{{ t('preview.sellerProfile.active') }}</dt>
          <dd>{{ details.seller.activeListings }}</dd>
        </div>
      </dl>
      <h3>{{ t('preview.sellerProfile.reviews') }}</h3>
      <blockquote>“{{ details.review }}”</blockquote>
      <p class="preview-profile-example">{{ t('preview.sellerProfile.example') }}</p>
      <Button
        severity="secondary"
        :label="t('preview.sellerProfile.back')"
        @click="$emit('back')"
      />
    </section>
    <ListingReferenceCard
      :listing="listing"
      :price="price"
      :person-label="t('preview.sellerProfile.seller')"
      :person-name="details.seller.name"
    />
  </div>
</template>
