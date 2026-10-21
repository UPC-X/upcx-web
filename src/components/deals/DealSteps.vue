<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { Conversation } from '@/types/chat';
import type { DealEvent } from '@/types/deal';
import { dealActor } from '@/features/deals/dealSteps';
const props = defineProps<{ events: DealEvent[]; conversation: Conversation; studentId: string }>();
const { t, locale } = useI18n();
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
</script>
<template>
  <section v-if="events.length" class="deal-steps-section">
    <h3>{{ t('deal.steps') }}</h3>
    <ol class="deal-steps">
      <li v-for="event in events" :key="event.id">
        <strong>{{
          t('deal.events.' + event.type, {
            name: dealActor(props.conversation, props.studentId, event.actorId, t),
          })
        }}</strong>
        <q v-if="event.reason" class="deal-reason">{{ event.reason }}</q>
        <time :datetime="event.createdAt">{{ date(event.createdAt) }}</time>
      </li>
    </ol>
  </section>
</template>
