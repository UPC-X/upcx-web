<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Message } from '@/types/chat';
const props = defineProps<{ messages: Message[]; studentId: string; otherName: string }>();
const emit = defineEmits<{ report: [messageId: string] }>();
const { t, locale } = useI18n();
const history = ref<HTMLElement>();
const language = computed(() => (locale.value === 'en_US' ? 'en-US' : 'es-PE'));
function day(date: string) {
  return new Intl.DateTimeFormat(language.value, { dateStyle: 'long' }).format(new Date(date));
}
function time(date: string) {
  return new Intl.DateTimeFormat(language.value, { hour: '2-digit', minute: '2-digit' }).format(
    new Date(date),
  );
}
const rows = computed(() =>
  props.messages.map((message, index) => ({
    message,
    day:
      index === 0 || day(message.createdAt) !== day(props.messages[index - 1]!.createdAt)
        ? day(message.createdAt)
        : '',
  })),
);
watch(
  () => props.messages,
  async (messages, old) => {
    const node = history.value;
    const nearBottom = !node || node.scrollHeight - node.scrollTop - node.clientHeight < 80;
    const last = messages.at(-1);
    const sent = last?.id !== old?.at(-1)?.id && last?.senderId === props.studentId;
    await nextTick();
    if (history.value && (nearBottom || sent || !old?.length))
      history.value.scrollTop = history.value.scrollHeight;
  },
  { immediate: true },
);
</script>
<template>
  <div
    ref="history"
    class="chat-history"
    role="log"
    aria-live="polite"
    aria-relevant="additions"
    :aria-label="t('chat.history')"
    tabindex="0"
  >
    <p v-if="!messages.length" class="chat-muted chat-no-messages">{{ t('chat.noMessages') }}</p>
    <template v-for="row in rows" :key="row.message.id">
      <p v-if="row.day" class="chat-day">{{ row.day }}</p>
      <article
        class="chat-message"
        :class="{ 'chat-message--sent': row.message.senderId === studentId }"
        :data-message-id="row.message.id"
        :aria-busy="row.message.pending || undefined"
      >
        <p>{{ row.message.content }}</p>
        <footer>
          <span>{{ row.message.senderId === studentId ? t('chat.you') : otherName }}</span
          ><time :datetime="row.message.createdAt">{{
            row.message.pending ? t('chat.sending') : time(row.message.createdAt)
          }}</time
          ><button
            v-if="row.message.senderId !== studentId"
            type="button"
            class="chat-message-report"
            :aria-label="t('safety.reportMessage')"
            :title="t('safety.reportMessage')"
            @click="emit('report', row.message.id)"
          >
            <i class="pi pi-flag" aria-hidden="true" />
          </button>
        </footer>
      </article>
    </template>
    <p v-if="messages.length >= 200" class="chat-muted">{{ t('chat.recent') }}</p>
  </div>
</template>
