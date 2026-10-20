<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CatalogListing } from '@/features/catalog/types';
import type { RouteLocationRaw } from 'vue-router';
const props = defineProps<{
  listing: CatalogListing;
  saving: boolean;
  hideSave?: boolean;
  production?: boolean;
  to?: RouteLocationRaw;
  variant?: 'catalog' | 'saved' | 'profile';
}>();
defineEmits<{ save: [] }>();
const { t, locale } = useI18n();
const price = computed(() =>
  new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
  }).format(props.listing.price),
);
</script>
<template>
  <article
    class="preview-card"
    :aria-labelledby="'listing-' + listing.id"
    :data-listing-id="listing.id"
  >
    <div class="preview-card__image">
      <RouterLink v-if="to" :to="to" tabindex="-1" aria-hidden="true">
        <img :src="listing.image.src" alt="" loading="lazy" />
      </RouterLink>
      <img v-else :src="listing.image.src" :alt="listing.image.alt" loading="lazy" />
      <span
        v-if="variant !== 'profile'"
        class="preview-available"
        :class="{ 'preview-available--reserved': listing.status === 'reserved' }"
        ><i
          :class="listing.status === 'reserved' ? 'pi pi-lock' : 'pi pi-check'"
          aria-hidden="true"
        />{{ t('preview.' + (listing.status ?? 'available')) }}</span
      >
    </div>
    <div class="preview-card__body">
      <h3 :id="'listing-' + listing.id">
        <RouterLink v-if="to" :to="to">{{ listing.title }}</RouterLink
        ><template v-else>{{ listing.title }}</template>
      </h3>
      <p class="preview-card__meta">
        {{
          listing.offerType === 'product'
            ? t('preview.conditions.' + listing.condition) + ' · '
            : ''
        }}{{ listing.campus }}
      </p>
      <div class="preview-card__price">
        <strong>{{ price }}</strong
        ><button
          v-if="!hideSave"
          type="button"
          :aria-pressed="listing.saved"
          :aria-label="
            t(
              production
                ? listing.saved
                  ? 'market.unsaveItem'
                  : 'market.saveItem'
                : 'preview.' + (listing.saved ? 'unsave' : 'save'),
              { title: listing.title },
            )
          "
          :disabled="saving"
          @click="$emit('save')"
        >
          <i
            :class="listing.saved && variant !== 'saved' ? 'pi pi-heart-fill' : 'pi pi-heart'"
            aria-hidden="true"
          />
        </button>
      </div>
      <span v-if="variant === 'profile'" class="profile-listing-status">{{
        t('market.states.' + listing.status)
      }}</span>
      <div class="preview-card__seller">
        <span>{{ listing.seller.name }}</span
        ><span v-if="listing.seller.verified"
          >{{ t('preview.sellerVerified') }} <i class="pi pi-check" aria-hidden="true"
        /></span>
      </div>
    </div>
  </article>
</template>
