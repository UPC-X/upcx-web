<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import type { PaymentEvidence } from '@/types/paymentEvidence';
import type { Conversation } from '@/types/chat';
import { usePrivateEvidenceImage } from '@/features/paymentEvidences/usePrivateEvidenceImage';
import { evidenceErrorKey } from '@/i18n/paymentEvidenceMessages';
const props = defineProps<{ evidence: PaymentEvidence; conversation: Conversation }>();
const { t, locale } = useI18n();
const author = computed(() =>
  props.evidence.authorId === props.conversation.buyerId
    ? props.conversation.buyerName
    : props.evidence.authorId === props.conversation.sellerId
      ? props.conversation.sellerName
      : t('evidence.unknownAuthor', { id: props.evidence.authorId }),
);
const date = computed(() =>
  new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(props.evidence.createdAt)),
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
        <time :datetime="evidence.createdAt">{{ date }}</time>
      </div>
    </header>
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
  </article>
</template>
