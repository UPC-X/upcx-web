<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import type { Conversation } from '@/types/chat';
import type { usePaymentEvidences } from '@/features/paymentEvidences/usePaymentEvidences';
import PaymentEvidenceCard from './PaymentEvidenceCard.vue';
import { evidenceErrorKey } from '@/i18n/paymentEvidenceMessages';
const props = defineProps<{
  state: ReturnType<typeof usePaymentEvidences>;
  conversation: Conversation;
}>();
const { t } = useI18n();
const {
  evidences,
  loading,
  uploading,
  validating,
  success,
  error,
  actionError,
  validationError,
  file,
  preview,
  busy,
  eligible,
  canUpload,
  refresh,
  select,
  upload,
  clearSelection,
} = props.state;
const confirm = ref(false);
watch(eligible, (value) => {
  if (!value) confirm.value = false;
});
function choose(event: Event) {
  const input = event.target as HTMLInputElement;
  const candidate = input.files?.[0];
  input.value = '';
  void select(candidate);
}
async function attach() {
  if (await upload()) confirm.value = false;
}
</script>
<template>
  <section class="deal-card evidence-panel" :aria-label="t('evidence.eyebrow')">
    <aside class="preview-safety">
      <i class="pi pi-shield" aria-hidden="true" />
      <div>
        <strong>{{ t('evidence.safetyTitle') }}</strong>
        <p>{{ t('evidence.safety') }}</p>
      </div>
    </aside>
    <p v-if="!conversation.deal" class="deal-warning">{{ t('evidence.noDeal') }}</p>
    <template v-else>
      <p
        class="deal-status"
        :class="{ 'deal-status--agreed': conversation.deal.status === 'agreed' }"
      >
        <i class="pi pi-calendar" aria-hidden="true" />{{
          t('deal.states.' + conversation.deal.status)
        }}
      </p>
      <p v-if="!eligible && !loading" class="deal-muted">{{ t('evidence.readOnly') }}</p>
      <p v-if="loading" role="status">{{ t('evidence.loading') }}</p>
      <div v-if="error !== null" class="deal-error" role="alert">
        <p>{{ t(evidenceErrorKey(error)) }}</p>
        <Button
          v-if="![401, 403, 404].includes(error)"
          :label="t('evidence.retry')"
          severity="secondary"
          @click="refresh"
        />
      </div>
      <div v-if="eligible" class="evidence-selection">
        <label for="evidence-file">{{ t('evidence.select') }}</label>
        <input
          id="evidence-file"
          type="file"
          accept="image/jpeg,image/png"
          :disabled="!canUpload"
          aria-describedby="evidence-limits"
          @change="choose"
        />
        <p id="evidence-limits">{{ t('evidence.limits') }}</p>
        <p v-if="validating" role="status">{{ t('evidence.validating') }}</p>
        <p v-if="validationError" class="deal-error" role="alert">
          {{ t('evidence.validation.' + validationError) }}
        </p>
        <div v-if="preview" class="payment-evidence-card">
          <h3>{{ t('evidence.selected') }}</h3>
          <p class="evidence-filename">{{ file?.name }}</p>
          <img class="evidence-image" :src="preview" :alt="t('evidence.selected')" /><Button
            :label="t('evidence.remove')"
            severity="secondary"
            :disabled="busy"
            @click="clearSelection"
          />
        </div>
      </div>
      <p v-if="success" class="evidence-success" role="status">
        <i class="pi pi-check-circle" aria-hidden="true" />{{ t('evidence.success') }}
      </p>
      <p v-if="actionError !== null" class="deal-error" role="alert">
        {{ t(evidenceErrorKey(actionError)) }}
      </p>
      <h2>{{ t('evidence.existing') }}</h2>
      <p v-if="!loading && error === null && !evidences.length" class="deal-muted">
        {{ t('evidence.empty') }}
      </p>
      <div class="evidence-list">
        <PaymentEvidenceCard
          v-for="row in evidences"
          :key="row.id"
          :evidence="row"
          :conversation="conversation"
        />
      </div>
    </template>
    <footer class="deal-actions">
      <RouterLink
        v-if="conversation.deal"
        class="preview-link-button"
        :to="{ name: 'conversation-closeout', params: { id: conversation.id } }"
        >{{ t('closeout.link') }}</RouterLink
      >
      <RouterLink
        class="preview-link-button"
        :to="{ name: 'conversation', params: { id: conversation.id } }"
        >{{ t('deal.back') }}</RouterLink
      >
      <Button
        v-if="eligible"
        :label="t(uploading ? 'evidence.uploading' : 'evidence.attach')"
        icon="pi pi-upload"
        :loading="uploading"
        :disabled="!file || !canUpload"
        @click="confirm = true"
      />
    </footer>
    <Dialog
      v-model:visible="confirm"
      modal
      :header="t('evidence.confirm')"
      :closable="!uploading"
      :close-on-escape="!uploading"
      :style="{ width: 'min(480px, calc(100vw - 40px))' }"
    >
      <p>{{ t('evidence.confirmation') }}</p>
      <p class="evidence-filename">{{ file?.name }}</p>
      <p v-if="actionError !== null" role="alert" class="deal-error">
        {{ t(evidenceErrorKey(actionError)) }}
      </p>
      <template #footer
        ><Button
          :label="t('evidence.keep')"
          severity="secondary"
          :disabled="uploading"
          @click="confirm = false" /><Button
          :label="t(uploading ? 'evidence.uploading' : 'evidence.attach')"
          :disabled="!canUpload || !file"
          :loading="uploading"
          @click="attach"
      /></template>
    </Dialog>
  </section>
</template>
