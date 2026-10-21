<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { CatalogListing, ListingDetails } from '@/features/catalog/types';
import ListingGallery from './ListingGallery.vue';
withDefaults(
  defineProps<{
    listing: CatalogListing;
    details: ListingDetails;
    price: string;
    conditionLabel?: string;
    availabilityLabel?: string;
    statusLabel?: string;
    statusIcon?: string;
    profileEnabled?: boolean;
    production?: boolean;
    publishedLabel?: string;
    reviewCount?: number;
    statusTone?: 'warning' | 'neutral';
  }>(),
  { profileEnabled: true },
);
defineEmits<{ profile: [] }>();
const { t } = useI18n();
</script>
<template>
  <div class="preview-detail-grid">
    <div class="preview-detail-left">
      <ListingGallery :images="details.gallery" :title="listing.title" />
      <section class="preview-about" aria-labelledby="preview-about-title">
        <h2 id="preview-about-title">{{ t('preview.detail.about') }}</h2>
        <p
          v-for="(paragraph, index) in details.paragraphs"
          :key="index"
          class="listing-description"
        >
          {{ paragraph }}
        </p>
        <slot name="about-actions" />
      </section>
    </div>
    <section class="preview-detail-info" aria-labelledby="preview-product-title">
      <div class="preview-detail-badges">
        <span
          class="preview-trust-badge"
          :class="{
            'preview-available--reserved':
              statusTone === 'warning' || listing.status === 'reserved',
            'listing-status--neutral': statusTone === 'neutral',
          }"
          ><i
            :class="
              'pi ' + (statusIcon ?? (listing.status === 'reserved' ? 'pi-lock' : 'pi-check'))
            "
            aria-hidden="true"
          />{{ statusLabel ?? t('preview.' + (listing.status ?? 'available')) }}</span
        ><span v-if="listing.seller.verified" class="preview-trust-badge"
          ><i class="pi pi-shield" aria-hidden="true" />{{ t('preview.verified') }}</span
        ><slot name="badges" />
      </div>
      <h2 id="preview-product-title">{{ listing.title }}</h2>
      <p class="preview-detail-meta">
        {{ t('preview.categories.' + listing.category)
        }}<template v-if="publishedLabel || !production">
          · {{ publishedLabel ?? t('preview.detail.published') }}</template
        >
      </p>
      <strong class="preview-detail-price">{{ price }}</strong>
      <dl class="preview-detail-facts">
        <div v-if="listing.offerType === 'product' || conditionLabel">
          <dt>{{ t('preview.condition') }}</dt>
          <dd>{{ conditionLabel ?? t('preview.conditions.' + listing.condition) }}</dd>
        </div>
        <div>
          <dt>{{ t('preview.detail.deliveryCampus') }}</dt>
          <dd>{{ listing.campus }}</dd>
        </div>
        <div v-if="!production">
          <dt>{{ t('preview.offerType') }}</dt>
          <dd>{{ t('preview.detail.offer.' + listing.offerType) }}</dd>
        </div>
        <div v-if="!production">
          <dt>{{ t('preview.detail.availability') }}</dt>
          <dd>{{ availabilityLabel ?? t('preview.detail.unique') }}</dd>
        </div>
      </dl>
      <div class="preview-detail-seller">
        <span class="preview-seller-avatar" aria-hidden="true">{{ details.seller.initials }}</span>
        <div>
          <strong>{{ details.seller.name }}</strong>
          <p v-if="production && reviewCount !== undefined">
            {{
              reviewCount
                ? '★ ' + details.seller.rating + ' · ' + t('market.reviews', { count: reviewCount })
                : t('market.noReviews')
            }}
          </p>
          <p v-else-if="!production">
            <span :aria-label="t('preview.detail.rating', { rating: details.seller.rating })"
              >★ {{ details.seller.rating }}</span
            >
            · {{ t('preview.detail.deliveries', { count: details.seller.deliveries }) }}
          </p>
          <p v-if="production && profileEnabled">
            {{ t('market.activeListingsCount', { count: details.seller.activeListings }) }}
          </p>
        </div>
        <button
          v-if="!production || profileEnabled"
          class="preview-text-action"
          type="button"
          :disabled="profileEnabled === false"
          :title="profileEnabled === false ? t('preview.pending') : undefined"
          @click="$emit('profile')"
        >
          {{ t('preview.detail.profile') }}
        </button>
      </div>
      <aside
        class="preview-safety"
        :class="{ 'preview-safety--reserved': listing.status === 'reserved' }"
      >
        <i
          :class="listing.status === 'reserved' ? 'pi pi-info-circle' : 'pi pi-shield'"
          aria-hidden="true"
        />
        <div>
          <strong>{{
            t('preview.detail.' + (listing.status === 'reserved' ? 'reservedTitle' : 'safetyTitle'))
          }}</strong>
          <p>
            {{
              t(
                'preview.detail.' +
                  (listing.status === 'reserved' ? 'reservedDescription' : 'safety'),
              )
            }}
          </p>
        </div>
      </aside>
      <slot name="actions" />
    </section>
  </div>
</template>
