<script setup lang="ts">
import { RouterView } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { sessionLoading } from '@/services/authService';
import { installMarketplaceMessages } from '@/i18n/marketplaceMessages';
installMarketplaceMessages();
const { t } = useI18n();
</script>
<template>
  <div v-if="sessionLoading" class="session-loading" role="status" aria-live="polite">
    {{ t('market.restoring') }}
  </div>
  <RouterView v-slot="{ Component, route }"
    ><component v-show="!sessionLoading" :is="Component" :key="route.path"
  /></RouterView>
</template>
<style scoped>
.session-loading {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  color: var(--text-color);
  font-size: 1.1rem;
}
</style>
