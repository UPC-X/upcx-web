<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Conversation } from '@/types/chat';
import { isOpenDeal, type Deal } from '@/types/deal';
import DealSteps from './DealSteps.vue';
const props = defineProps<{ conversation: Conversation; studentId: string }>();
const { t, locale } = useI18n();
const language = computed(() => (locale.value === 'en_US' ? 'en-US' : 'es-PE'));
// Closed deals, newest first: each keeps its steps, receipts and reviews.
const closed = computed(() => props.conversation.dealHistory.filter((row) => !isOpenDeal(row)));
function money(value: number) {
  return new Intl.NumberFormat(language.value, { style: 'currency', currency: 'PEN' }).format(
    value,
  );
}
function date(value: string) {
  return new Intl.DateTimeFormat(language.value, { dateStyle: 'long', timeStyle: 'short' }).format(
    new Date(value),
  );
}
function reviewed(row: Deal) {
  return row.reviews.some((review) => review.reviewerId === props.studentId);
}
</script>
<template>
  <section v-if="closed.length" class="deal-card deal-history" aria-labelledby="deal-history-title">
    <h2 id="deal-history-title">{{ t('deal.history') }}</h2>
    <p class="deal-muted">{{ t('deal.historyHelp') }}</p>
    <article v-for="row in closed" :key="row.id" class="deal-history-item">
      <header>
        <span class="deal-outcome" :class="'deal-outcome--' + row.status">{{
          t('deal.outcomes.' + row.status)
        }}</span>
        <strong>{{ money(row.price) }}</strong>
      </header>
      <p>
        {{ row.meetingPoint }}, {{ row.campus }} ·
        <time :datetime="row.meetingAt">{{ date(row.meetingAt) }}</time>
      </p>
      <DealSteps :events="row.events" :conversation="conversation" :student-id="studentId" />
      <footer class="deal-history-actions">
        <RouterLink
          :to="{
            name: 'conversation-evidences',
            params: { id: conversation.id },
            query: { acuerdo: row.id },
          }"
          >{{ t('deal.historyEvidences') }}</RouterLink
        ><RouterLink
          v-if="row.status === 'completed'"
          :to="{
            name: 'conversation-closeout',
            params: { id: conversation.id },
            query: { acuerdo: row.id },
          }"
          >{{ t(reviewed(row) ? 'deal.historyCloseout' : 'deal.historyReview') }}</RouterLink
        >
      </footer>
    </article>
  </section>
</template>
