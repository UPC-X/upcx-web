<script setup lang="ts">
import { RouterView } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { serverWaking, warmServer } from '@/services/apiClient';
import { sessionLoading } from '@/services/authService';
warmServer();
const { t } = useI18n();
</script>
<template>
  <div v-if="sessionLoading" class="session-loading" role="status" aria-live="polite">
    {{ serverWaking ? t('app.waking') : t('app.restoring') }}
  </div>
  <p v-if="serverWaking && !sessionLoading" class="server-waking" role="status" aria-live="polite">
    {{ t('app.waking') }}
  </p>
  <RouterView v-slot="{ Component, route }"
    ><component
      v-show="!sessionLoading"
      :is="Component"
      :key="
        String(route.name).startsWith('conversation')
          ? 'conversation:' + route.params.id
          : route.path
      "
  /></RouterView>
</template>
<style scoped>
.server-waking {
  position: fixed;
  z-index: 1000;
  bottom: 1rem;
  left: 50%;
  transform: translateX(-50%);
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  background: var(--surface-card, white);
  box-shadow: 0 2px 16px #0002;
}
.session-loading {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  color: var(--text-color);
  font-size: 1.1rem;
}
</style>
