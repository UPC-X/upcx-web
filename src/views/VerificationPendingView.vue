<script setup lang="ts">
import { installMarketplaceMessages } from '@/i18n/marketplaceMessages';
installMarketplaceMessages();
import { computed, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AuthNotice from '@/components/auth/AuthNotice.vue';
import AuthField from '@/components/auth/AuthField.vue';
import {
  authService,
  pendingVerificationEmail,
  verificationChallenge,
} from '@/services/authService';
import { ApiError } from '@/services/apiClient';
const { t } = useI18n(),
  router = useRouter();
const now = ref(Date.now());
const timer = setInterval(() => {
  now.value = Date.now();
}, 1000);
onBeforeUnmount(() => clearInterval(timer));
const remaining = computed(() =>
  Math.max(
    0,
    Math.ceil(((verificationChallenge.value?.resendAvailableAt ?? 0) - now.value) / 1000),
  ),
);
const code = ref(''),
  email = ref(verificationChallenge.value?.email ?? pendingVerificationEmail.value),
  busy = ref(false),
  error = ref(''),
  sent = ref(false);
async function verify() {
  if (busy.value) return;
  if (!/^[0-9]{6}$/.test(code.value)) {
    error.value = t('auth.errors.codeInvalid');
    return;
  }
  busy.value = true;
  error.value = '';
  sent.value = false;
  try {
    await authService.verify(code.value);
    code.value = '';
    await router.push({ name: 'login' });
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('market.verificationError');
  } finally {
    busy.value = false;
  }
}
async function resend() {
  if (busy.value || remaining.value) return;
  const address = email.value.trim().toLowerCase();
  if (!/^[^@\s]+@upc\.edu\.pe$/.test(address)) {
    error.value = t('auth.errors.emailRequired');
    return;
  }
  busy.value = true;
  error.value = '';
  sent.value = false;
  try {
    await authService.resendVerification(address);
    email.value = address;
    code.value = '';
    sent.value = true;
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('market.error');
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <AuthLayout
    ><div class="auth-heading">
      <p class="auth-eyebrow">{{ t('auth.account') }}</p>
      <h1 id="auth-title" tabindex="-1">{{ t('auth.verificationTitle') }}</h1>
    </div>
    <AuthNotice
      :severity="verificationChallenge ? 'success' : 'warn'"
      :title="
        t(verificationChallenge ? 'auth.verificationSentTitle' : 'auth.verificationMissingTitle')
      "
      :message="verificationChallenge ? email : t('auth.verificationMissing')"
    />
    <p v-if="error" class="auth-field__help auth-field__help--error" role="alert">{{ error }}</p>
    <p v-if="sent" role="status">{{ t('market.codeSent', { email }) }}</p>
    <form v-if="verificationChallenge" class="auth-form" :aria-busy="busy" @submit.prevent="verify">
      <AuthField
        id="verification-code"
        v-model="code"
        :label="t('market.verificationCode')"
        autocomplete="one-time-code"
        inputmode="numeric"
        :maxlength="6"
        :disabled="busy"
        :hint="t('auth.codeHint')"
      /><Button type="submit" :label="t('market.verify')" :loading="busy" :disabled="busy" />
    </form>
    <!-- Without the sign-up challenge (another tab, a reload, someone else's sign-up), the code
         that verifies the email and sets the password is the recovery code. -->
    <form v-if="verificationChallenge" class="auth-form" :aria-busy="busy" @submit.prevent="resend">
      <Button
        type="submit"
        severity="secondary"
        :label="remaining ? t('market.resendWait', { seconds: remaining }) : t('market.resend')"
        :disabled="busy || remaining > 0"
      />
    </form>
    <RouterLink v-else class="auth-primary-link" :to="{ name: 'forgot' }"
      ><i class="pi pi-arrow-right" aria-hidden="true" />{{
        t('auth.recoverAccessLink')
      }}</RouterLink
    >
    <RouterLink class="auth-text-link auth-back" :to="{ name: 'login' }">{{
      t('auth.backLogin')
    }}</RouterLink>
  </AuthLayout>
</template>
