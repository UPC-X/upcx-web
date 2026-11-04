<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import type { PaymentEvidence } from '@/types/paymentEvidence';
import type { Conversation } from '@/types/chat';
import { usePrivateEvidenceImage } from '@/features/paymentEvidences/usePrivateEvidenceImage';
import { evidenceErrorKey } from '@/i18n/paymentEvidenceMessages';
const props = withDefaults(
  defineProps<{
    evidence: PaymentEvidence;
    conversation: Conversation;
    canAnswer?: boolean;
    canCorrect?: boolean;
    busy?: boolean;
  }>(),
  { canAnswer: false, canCorrect: false, busy: false },
);
const emit = defineEmits<{ received: []; dispute: []; correct: [] }>();
const { t, locale } = useI18n();
const language = computed(() => (locale.value === 'en_US' ? 'en-US' : 'es-PE'));
function name(id: string) {
  return id === props.conversation.buyerId
    ? props.conversation.buyerName
    : id === props.conversation.sellerId
      ? props.conversation.sellerName
      : t('evidence.unknownAuthor', { id });
}
const author = computed(() => name(props.evidence.authorId));
function date(value: string) {
  return new Intl.DateTimeFormat(language.value, { dateStyle: 'long', timeStyle: 'short' }).format(
    new Date(value),
  );
}
const amount = computed(() =>
  props.evidence.amount === null
    ? ''
    : new Intl.NumberFormat(language.value, { style: 'currency', currency: 'PEN' }).format(
        props.evidence.amount,
      ),
);
const { url, loading, error, load } = usePrivateEvidenceImage(props.evidence.id);
onMounted(() => void load());
</script>
<template>
  <article class="payment-evidence-card">
    <header>
      <i class="pi pi-receipt" aria-hidden="true" />
      <div>
        <h3>{{ t('evidence.shared') }}</h3>
        <p>{{ t('evidence.author', { name: author }) }}</p>
        <time :datetime="evidence.createdAt">{{ date(evidence.createdAt) }}</time>
      </div>
    </header>
    <p class="evidence-status" :class="'evidence-status--' + evidence.status">
      {{ t('evidence.statuses.' + evidence.status) }}
    </p>
    <p v-if="evidence.status !== 'sent' && evidence.reviewedBy && evidence.reviewedAt">
      {{
        t('evidence.answeredBy', {
          name: name(evidence.reviewedBy),
          date: date(evidence.reviewedAt),
        })
      }}
    </p>
    <q v-if="evidence.note" class="evidence-note">{{ evidence.note }}</q>
    <dl v-if="evidence.method || amount || evidence.reference" class="evidence-details">
      <div v-if="evidence.method">
        <dt>{{ t('evidence.method') }}</dt>
        <dd>{{ t('evidence.methods.' + evidence.method) }}</dd>
      </div>
      <div v-if="amount">
        <dt>{{ t('evidence.amount') }}</dt>
        <dd>{{ amount }}</dd>
      </div>
      <div v-if="evidence.reference">
        <dt>{{ t('evidence.reference') }}</dt>
        <dd>{{ evidence.reference }}</dd>
      </div>
    </dl>
    <p v-if="evidence.replacesId" class="deal-muted">{{ t('evidence.replaces') }}</p>
    <p v-if="evidence.replacedBy" class="deal-muted">{{ t('evidence.replaced') }}</p>
    <p v-if="loading" role="status">{{ t('evidence.loading') }}</p>
    <div v-if="error !== null" role="alert">
      <p>{{ t(evidenceErrorKey(error)) }}</p>
      <Button
        v-if="![401, 403, 404].includes(error)"
        :label="t('evidence.retry')"
        severity="secondary"
        @click="load"
      />
    </div>
    <img
      v-if="url"
      class="evidence-image"
      :src="url"
      :alt="t('evidence.image', { name: author })"
      loading="lazy"
    />
    <footer v-if="canAnswer || canCorrect" class="evidence-actions">
      <Button
        v-if="canAnswer"
        icon="pi pi-check"
        :label="t('evidence.markReceived')"
        :disabled="busy"
        @click="emit('received')"
      /><Button
        v-if="canAnswer"
        severity="secondary"
        :label="t('evidence.dispute')"
        :disabled="busy"
        @click="emit('dispute')"
      /><Button
        v-if="canCorrect"
        severity="secondary"
        :label="t('evidence.correct')"
        :disabled="busy"
        @click="emit('correct')"
      />
    </footer>
  </article>
</template>
