<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import Dialog from '@/components/ui/Dialog.vue';
import { useTermsAcceptance } from '@/features/auth/useTermsAcceptance';
import { termsPrompt } from '@/services/authService';
const { t } = useI18n();
const { pending, busy, error, outdated, accept } = useTermsAcceptance();
function reload() {
  window.location.reload();
}
</script>
<template>
  <aside v-if="pending" class="terms-banner">
    <p>{{ t('termsGate.banner') }}</p>
    <Button :label="t('termsGate.review')" size="small" @click="termsPrompt = true" />
  </aside>
  <Dialog
    v-model:visible="termsPrompt"
    modal
    :header="t('termsGate.title')"
    :closable="!busy"
    :close-on-escape="!busy"
    :style="{ width: 'min(640px, calc(100vw - 32px))' }"
  >
    <div class="terms-text">
      <p>{{ t('termsGate.intro') }}</p>
      <p>{{ t('auth.termsIntro') }}</p>
      <p>{{ t('auth.termsResponsibilities') }}</p>
      <p>{{ t('auth.termsOperation') }}</p>
      <p>{{ t('auth.termsConsultation') }}</p>
      <RouterLink :to="{ name: 'terms' }" target="_blank" rel="noopener noreferrer">{{
        t('auth.termsLink')
      }}</RouterLink>
      <p v-if="error" role="alert">{{ t(error) }}</p>
    </div>
    <template #footer>
      <Button
        :label="t('termsGate.later')"
        severity="secondary"
        :disabled="busy"
        @click="termsPrompt = false"
      />
      <Button v-if="outdated" :label="t('termsGate.reload')" @click="reload" />
      <Button
        v-else
        :label="t('termsGate.accept')"
        :disabled="busy"
        :loading="busy"
        @click="accept"
      />
    </template>
  </Dialog>
</template>
