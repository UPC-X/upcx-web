<script setup lang="ts">
import { watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import Dialog from '@/components/ui/Dialog.vue';
import { useLogout } from '@/features/profile/useLogout';
const visible = defineModel<boolean>({ required: true });
const router = useRouter();
const { t } = useI18n();
const { busy, error, logout } = useLogout(async () => {
  visible.value = false;
  await router.replace({ name: 'login' });
});
watch(visible, (value) => {
  if (value) error.value = false;
});
</script>
<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="t('profile.logoutTitle')"
    :closable="!busy"
    :close-on-escape="!busy"
    :style="{ width: 'min(480px, calc(100vw - 40px))' }"
  >
    <p>{{ t('profile.logoutText') }}</p>
    <p v-if="error" role="alert">{{ t('profile.logoutError') }}</p>
    <template #footer>
      <Button
        :label="t('profile.logoutCancel')"
        severity="secondary"
        :disabled="busy"
        @click="visible = false"
      />
      <Button
        :label="t('profile.logoutConfirm')"
        icon="pi pi-sign-out"
        :disabled="busy"
        :loading="busy"
        @click="logout"
      />
    </template>
  </Dialog>
</template>
