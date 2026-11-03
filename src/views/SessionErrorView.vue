<script setup lang="ts">
import { installMarketplaceMessages } from '@/i18n/marketplaceMessages';
installMarketplaceMessages();
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
const { t } = useI18n(),
  route = useRoute(),
  router = useRouter();
function retry() {
  const path = typeof route.query.returnTo === 'string' ? route.query.returnTo : '/inicio';
  void router.replace(path.startsWith('/') && !path.startsWith('//') ? path : '/inicio');
}
</script>
<template>
  <AuthLayout
    ><h1 id="auth-title" tabindex="-1">{{ t('market.sessionError') }}</h1>
    <Button :label="t('market.retry')" @click="retry"
  /></AuthLayout>
</template>
