<script setup lang="ts">
import { computed, ref, watch } from 'vue';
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
const imageFailed = ref(false);
watch(
  () => props.listing.image.src,
  () => (imageFailed.value = false),
);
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
        <img
          v-if="listing.image.src && !imageFailed"
          :src="listing.image.src"
          alt=""
          loading="lazy"
          decoding="async"
          :srcset="
            listing.image.full
              ? listing.image.src + ' 480w, ' + listing.image.full + ' 1600w'
              : undefined
          "
          sizes="(max-width: 600px) 45vw, 280px"
          @error="imageFailed = true"
        />
      </RouterLink>
      <img
        v-else-if="listing.image.src && !imageFailed"
        :src="listing.image.src"
        :alt="listing.image.alt"
        loading="lazy"
        decoding="async"
        :srcset="
          listing.image.full
            ? listing.image.src + ' 480w, ' + listing.image.full + ' 1600w'
            : undefined
        "
        sizes="(max-width: 600px) 45vw, 280px"
        @error="imageFailed = true"
      />
      <span
        v-if="!listing.image.src || imageFailed"
        class="preview-card__placeholder"
        :class="{ 'preview-card__placeholder--compact': variant === 'profile' }"
        role="img"
        :aria-label="t('preview.imageUnavailable')"
      >
        <i class="pi pi-image" aria-hidden="true" />
        <span aria-hidden="true">{{ t('preview.imageUnavailable') }}</span>
      </span>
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
<style scoped>
.preview-card__image {
  aspect-ratio: 324 / 234;
}
.preview-card__image > a {
  height: 100%;
}
.preview-card__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  color: #626262;
  background: #f3f1ee;
  font-size: 12px;
  text-align: center;
  pointer-events: none;
}
.preview-card__placeholder .pi {
  font-size: 24px;
}
.preview-card__placeholder--compact > span {
  display: none;
}
</style>
