<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import Dialog from '@/components/ui/Dialog.vue';
import InputText from '@/components/ui/InputText.vue';
import { useAccountDeletion } from '@/features/profile/useAccountDeletion';
import { currentStudent } from '@/services/authService';
const { t } = useI18n();
const router = useRouter();
// The email is shown while the dialog is open; closing the session clears the student.
const email = currentStudent.value?.email ?? '';
const { open, challengeId, code, busy, error, openDeals, start, requestCode, confirm } =
  useAccountDeletion(() =>
    router.replace({ name: 'account-deletion', query: { estado: 'eliminada' } }),
  );
</script>
<template>
  <section class="deletion-entry">
    <h3>{{ t('deletion.title') }}</h3>
    <p class="profile-muted">{{ t('deletion.summary') }}</p>
    <RouterLink :to="{ name: 'account-deletion' }">{{ t('deletion.details') }}</RouterLink>
    <Button :label="t('deletion.title')" severity="secondary" @click="start" />
  </section>
  <Dialog
    v-model:visible="open"
    modal
    :header="t('deletion.dialogTitle')"
    :closable="!busy"
    :close-on-escape="!busy"
    :style="{ width: 'min(560px, calc(100vw - 32px))' }"
  >
    <div class="deletion-dialog">
      <template v-if="!challengeId">
        <h3>{{ t('deletion.removedTitle') }}</h3>
        <p>{{ t('deletion.removedText') }}</p>
        <h3>{{ t('deletion.keptTitle') }}</h3>
        <p>{{ t('deletion.keptText') }}</p>
      </template>
      <form v-else id="deletion-form" novalidate @submit.prevent="confirm">
        <p>{{ t('deletion.codeHelp', { email }) }}</p>
        <label for="deletion-code">{{ t('deletion.code') }}</label>
        <InputText
          id="deletion-code"
          v-model="code"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          :disabled="busy"
          :aria-invalid="error === 'deletion.codeInvalid' ? 'true' : undefined"
        />
      </form>
      <p v-if="error" role="alert">{{ t(error) }}</p>
      <RouterLink v-if="openDeals" :to="{ name: 'chats' }" @click="open = false">{{
        t('deletion.openDeals')
      }}</RouterLink>
    </div>
    <template #footer>
      <Button
        :label="t('deletion.cancel')"
        severity="secondary"
        :disabled="busy"
        @click="open = false"
      />
      <template v-if="challengeId">
        <Button
          :label="t('deletion.resend')"
          severity="secondary"
          text
          :disabled="busy"
          @click="requestCode"
        />
        <Button
          type="submit"
          form="deletion-form"
          :label="t('deletion.confirm')"
          :disabled="busy"
          :loading="busy"
        />
      </template>
      <Button
        v-else
        :label="t('deletion.sendCode')"
        :disabled="busy"
        :loading="busy"
        @click="requestCode"
      />
    </template>
  </Dialog>
</template>
