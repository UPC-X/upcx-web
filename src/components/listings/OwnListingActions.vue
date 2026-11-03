<script setup lang="ts">
import Button from '@/components/ui/Button.vue';
import { useI18n } from 'vue-i18n';
import type { OwnListingStatus, Availability } from '@/features/listings/types';
defineProps<{ status: OwnListingStatus; availability: Availability }>();
defineEmits<{ edit: []; reserve: []; sell: []; pause: []; withdraw: [] }>();
const { t } = useI18n();
</script>
<template>
  <div class="seller-own-actions">
    <div class="seller-own-primary">
      <Button :label="t('seller.editAction')" @click="$emit('edit')" /><Button
        v-if="status === 'available' && availability === 'single'"
        severity="secondary"
        :label="t('seller.reserve')"
        @click="$emit('reserve')"
      />
    </div>
    <div class="seller-own-secondary">
      <Button
        v-if="availability === 'single'"
        severity="secondary"
        :label="t('seller.sell')"
        @click="$emit('sell')"
      /><Button
        v-if="status === 'available'"
        severity="secondary"
        :label="t('seller.pause')"
        @click="$emit('pause')"
      /><Button
        severity="secondary"
        class="seller-withdraw"
        :label="t('seller.withdraw')"
        @click="$emit('withdraw')"
      />
    </div>
  </div>
</template>
