<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AuthNotice from '@/components/auth/AuthNotice.vue';
import { verificationChallenge } from '@/services/authService';
const { t } = useI18n();
</script>

<template>
  <AuthLayout>
    <div class="auth-heading">
      <p class="auth-eyebrow">{{ t('auth.account') }}</p>
      <h1 id="auth-title" tabindex="-1">{{ t('auth.verificationTitle') }}</h1>
    </div>
    <AuthNotice
      :severity="verificationChallenge ? 'success' : 'warn'"
      :title="
        t(verificationChallenge ? 'auth.verificationSentTitle' : 'auth.verificationMissingTitle')
      "
      :message="t(verificationChallenge ? 'auth.verificationPending' : 'auth.verificationMissing')"
    />
    <RouterLink class="auth-primary-link" :to="{ name: 'login' }">{{
      t('auth.backLogin')
    }}</RouterLink>
  </AuthLayout>
</template>
