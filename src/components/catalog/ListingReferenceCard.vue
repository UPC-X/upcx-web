<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { CatalogListing } from '@/features/catalog/types';
defineProps<{ listing: CatalogListing; price: string; personLabel: string; personName: string }>();
const { t } = useI18n();
</script>
<template>
  <aside class="preview-profile-reference">
    <img v-if="listing.image.src" :src="listing.image.src" :alt="listing.image.alt" />
    <p class="preview-eyebrow">{{ t('preview.sellerProfile.reference') }}</p>
    <h3>{{ listing.title }}</h3>
    <strong class="preview-profile-price">{{ price }}</strong>
    <dl>
      <div>
        <dt>{{ personLabel }}</dt>
        <dd>{{ personName }}</dd>
      </div>
      <div>
        <dt>{{ t('preview.sellerProfile.campus') }}</dt>
        <dd>{{ listing.campus }}</dd>
      </div>
    </dl>
    <aside class="preview-safety">
      <i class="pi pi-shield" aria-hidden="true" />
      <div>
        <strong>{{ t('preview.sellerProfile.safetyTitle') }}</strong>
        <p>{{ t('preview.sellerProfile.safety') }}</p>
      </div>
    </aside>
  </aside>
</template>
