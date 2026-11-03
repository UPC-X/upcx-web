<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import Dialog from '@/components/ui/Dialog.vue';
import InputText from '@/components/ui/InputText.vue';
import Textarea from '@/components/ui/Textarea.vue';
import type { Conversation } from '@/types/chat';
import type { PaymentEvidence } from '@/types/paymentEvidence';
import { participantName } from '@/types/chat';
import type { usePaymentEvidences } from '@/features/paymentEvidences/usePaymentEvidences';
import { EVIDENCE_NOTE_LIMIT } from '@/features/paymentEvidences/validation';
import PaymentEvidenceCard from './PaymentEvidenceCard.vue';
import { evidenceErrorKey } from '@/i18n/paymentEvidenceMessages';
import { apiErrorKey } from '@/i18n/apiErrorMessages';
const props = defineProps<{
  state: ReturnType<typeof usePaymentEvidences>;
  conversation: Conversation;
  studentId: string;
}>();
const { t, locale } = useI18n();
const {
  shown,
  deal,
  previous,
  loading,
  uploading,
  validating,
  answering,
  success,
  error,
  actionError,
  actionCode,
  validationError,
  details,
  detailErrors,
  replacing,
  file,
  preview,
  busy,
  eligible,
  canUpload,
  canAnswer,
  canCorrect,
  refresh,
  select,
  upload,
  answer,
  startCorrection,
  stopCorrection,
  clearSelection,
} = props.state;
const confirm = ref(false);
/** The receipt being answered, and whether the answer declares it received or disputes it. */
const pendingAnswer = shallowRef<{ row: PaymentEvidence; received: boolean } | null>(null);
const note = ref('');
const answerVisible = computed({
  get: () => pendingAnswer.value !== null,
  set: (visible) => {
    if (!visible) pendingAnswer.value = null;
  },
});
const otherName = computed(() => participantName(props.conversation, props.studentId));
const actionMessage = computed(() =>
  t(apiErrorKey(actionCode.value, evidenceErrorKey(actionError.value))),
);
const corrected = computed(() => shown.value.find((row) => row.id === replacing.value) ?? null);
watch(eligible, (value) => {
  if (!value) confirm.value = false;
});
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(value));
}
function choose(event: Event) {
  const input = event.target as HTMLInputElement;
  const candidate = input.files?.[0];
  input.value = '';
  void select(candidate);
}
async function attach() {
  if (await upload()) confirm.value = false;
}
function ask(row: PaymentEvidence, received: boolean) {
  note.value = '';
  detailErrors.value = {};
  pendingAnswer.value = { row, received };
}
async function sendAnswer() {
  const pending = pendingAnswer.value;
  if (pending && (await answer(pending.row, pending.received, note.value)))
    pendingAnswer.value = null;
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
    <p v-if="!deal" class="deal-warning">{{ t('evidence.noDeal') }}</p>
    <template v-else>
      <p v-if="previous" class="closeout-previous">
        {{ t('evidence.previous', { date: date(deal.meetingAt) }) }}
        <RouterLink :to="{ name: 'conversation-evidences', params: { id: conversation.id } }">{{
          t('evidence.current')
        }}</RouterLink>
      </p>
      <p class="deal-status" :class="{ 'deal-status--agreed': deal.status === 'agreed' }">
        <i class="pi pi-calendar" aria-hidden="true" />{{ t('deal.states.' + deal.status) }}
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
        <p v-if="corrected" class="deal-warning" role="status">
          {{ t('evidence.correcting', { date: date(corrected.createdAt) }) }}
          <Button
            :label="t('evidence.stopCorrecting')"
            text
            :disabled="busy"
            @click="stopCorrection"
          />
        </p>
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
        <fieldset class="evidence-declared" :disabled="busy">
          <legend>{{ t('evidence.detailsTitle') }}</legend>
          <p class="deal-muted">{{ t('evidence.detailsHelp') }}</p>
          <div class="deal-fields">
            <div>
              <label for="evidence-method">{{ t('evidence.method') }}</label
              ><select id="evidence-method" v-model="details.method">
                <option value="">{{ t('evidence.methodNone') }}</option>
                <option v-for="method in ['yape', 'plin', 'other']" :key="method" :value="method">
                  {{ t('evidence.methods.' + method) }}
                </option>
              </select>
            </div>
            <div>
              <label for="evidence-amount">{{ t('evidence.amount') }}</label
              ><InputText
                id="evidence-amount"
                v-model="details.amount"
                inputmode="decimal"
                :aria-invalid="!!detailErrors.amount"
                aria-describedby="evidence-amount-error"
              />
              <p v-if="detailErrors.amount" id="evidence-amount-error" class="deal-error">
                {{ t('evidence.amountError') }}
              </p>
            </div>
            <div class="deal-field-wide">
              <label for="evidence-reference">{{ t('evidence.reference') }}</label
              ><InputText
                id="evidence-reference"
                v-model="details.reference"
                :maxlength="4"
                :aria-invalid="!!detailErrors.reference"
                aria-describedby="evidence-reference-hint evidence-reference-error"
              />
              <p id="evidence-reference-hint" class="deal-muted">
                {{ t('evidence.referenceHint') }}
              </p>
              <p v-if="detailErrors.reference" id="evidence-reference-error" class="deal-error">
                {{ t('evidence.referenceError') }}
              </p>
            </div>
          </div>
        </fieldset>
      </div>
      <p v-if="success" class="evidence-success" role="status">
        <i class="pi pi-check-circle" aria-hidden="true" />{{ t('evidence.success') }}
      </p>
      <p v-if="actionError !== null && !confirm && !pendingAnswer" class="deal-error" role="alert">
        {{ actionMessage }}
      </p>
      <h2>{{ t('evidence.existing') }}</h2>
      <p v-if="!loading && error === null && !shown.length" class="deal-muted">
        {{ t('evidence.empty') }}
      </p>
      <div class="evidence-list">
        <PaymentEvidenceCard
          v-for="row in shown"
          :key="row.id"
          :evidence="row"
          :conversation="conversation"
          :can-answer="canAnswer(row)"
          :can-correct="canCorrect(row)"
          :busy="busy"
          @received="ask(row, true)"
          @dispute="ask(row, false)"
          @correct="startCorrection(row)"
        />
      </div>
    </template>
    <footer class="deal-actions">
      <RouterLink
        v-if="deal"
        class="preview-link-button"
        :to="{
          name: 'conversation-closeout',
          params: { id: conversation.id },
          query: previous ? { acuerdo: deal.id } : {},
        }"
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
      <p v-if="detailErrors.amount || detailErrors.reference" role="alert" class="deal-error">
        {{ t('evidence.detailsInvalid') }}
      </p>
      <p v-if="actionError !== null" role="alert" class="deal-error">{{ actionMessage }}</p>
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
    <Dialog
      v-model:visible="answerVisible"
      modal
      :header="t(pendingAnswer?.received ? 'evidence.receivedTitle' : 'evidence.disputeTitle')"
      :closable="answering === null"
      :close-on-escape="answering === null"
      :style="{ width: 'min(480px, calc(100vw - 40px))' }"
    >
      <p v-if="pendingAnswer?.received">{{ t('evidence.receivedText') }}</p>
      <div v-else class="deal-dialog-field">
        <p>{{ t('evidence.disputeText', { name: otherName }) }}</p>
        <label for="evidence-note">{{ t('evidence.note') }}</label>
        <Textarea
          id="evidence-note"
          v-model="note"
          rows="3"
          :maxlength="EVIDENCE_NOTE_LIMIT"
          :disabled="answering !== null"
          :aria-invalid="!!detailErrors.note"
          aria-describedby="evidence-note-hint evidence-note-error"
        />
        <p id="evidence-note-hint" class="deal-muted">{{ t('evidence.noteHint') }}</p>
        <p v-if="detailErrors.note" id="evidence-note-error" class="deal-error">
          {{ t('evidence.noteError') }}
        </p>
      </div>
      <p v-if="actionError !== null" role="alert" class="deal-error">{{ actionMessage }}</p>
      <template #footer
        ><Button
          :label="t('evidence.keepAnswer')"
          severity="secondary"
          :disabled="answering !== null"
          @click="pendingAnswer = null" /><Button
          :label="t(pendingAnswer?.received ? 'evidence.markReceived' : 'evidence.dispute')"
          :disabled="busy"
          :loading="answering !== null"
          @click="sendAnswer"
      /></template>
    </Dialog>
  </section>
</template>
