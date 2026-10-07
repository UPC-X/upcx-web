<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CatalogListing } from '@/features/catalog/types';
const props = defineProps<{ listing: CatalogListing; saving: boolean }>();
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
      <img :src="listing.image.src" :alt="listing.image.alt" /><span class="preview-available"
        ><i class="pi pi-check" aria-hidden="true" />{{ t('preview.available') }}</span
      >
    </div>
    <div class="preview-card__body">
      <h3 :id="'listing-' + listing.id">{{ listing.title }}</h3>
      <p class="preview-card__meta">
        {{ t('preview.conditions.' + listing.condition) }} · {{ listing.campus }}
      </p>
      <div class="preview-card__price">
        <strong>{{ price }}</strong
        ><button
          type="button"
          :aria-pressed="listing.saved"
          :aria-label="
            t('preview.' + (listing.saved ? 'unsave' : 'save'), { title: listing.title })
          "
          :disabled="saving"
          @click="$emit('save')"
        >
          <i :class="listing.saved ? 'pi pi-heart-fill' : 'pi pi-heart'" aria-hidden="true" />
        </button>
      </div>
      <div class="preview-card__seller">
        <span>{{ listing.seller.name }}</span
        ><span v-if="listing.seller.verified"
          >{{ t('preview.sellerVerified') }} <i class="pi pi-check" aria-hidden="true"
        /></span>
      </div>
    </div>
  </article>
</template>
