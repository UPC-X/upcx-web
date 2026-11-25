<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Message } from '@/types/chat';
import ChatPhoto from './ChatPhoto.vue';
import ChatVoice from './ChatVoice.vue';
import { mentionsPhone } from '@/features/chats/phoneMention';
const props = defineProps<{
  messages: Message[];
  studentId: string;
  otherName: string;
  /** False once the contact closed: what was said stays readable, but nobody answers it. */
  canReply?: boolean;
}>();
const emit = defineEmits<{ report: [messageId: string]; reply: [message: Message] }>();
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
const byId = computed(() => new Map(props.messages.map((message) => [message.id, message])));
function author(message: Message) {
  return message.senderId === props.studentId ? t('chat.you') : props.otherName;
}
const rows = computed(() =>
  props.messages.map((message, index) => ({
    message,
    // Undefined when the answered message is older than the loaded ones.
    quoted: message.replyToId ? byId.value.get(message.replyToId) : undefined,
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
        <blockquote v-if="row.message.replyToId" class="chat-quote">
          <template v-if="row.quoted">
            <cite>{{ author(row.quoted) }}</cite>
            {{ row.quoted.content || t(row.quoted.hasVoice ? 'chat.voiceNote' : 'chat.photo') }}
          </template>
          <template v-else>{{ t('chat.earlierMessage') }}</template>
        </blockquote>
        <ChatPhoto
          v-if="row.message.hasPhoto && !row.message.pending"
          :message-id="row.message.id"
        />
        <ChatVoice
          v-if="row.message.hasVoice && !row.message.pending"
          :message-id="row.message.id"
          :duration-ms="row.message.voiceDurationMs ?? 0"
        />
        <p v-if="row.message.content">{{ row.message.content }}</p>
        <footer>
          <span>{{ author(row.message) }}</span
          ><time :datetime="row.message.createdAt">{{
            row.message.pending ? t('chat.sending') : time(row.message.createdAt)
          }}</time
          ><button
            v-if="canReply && !row.message.pending"
            type="button"
            class="chat-message-report chat-message-reply"
            :aria-label="t('chat.reply')"
            :title="t('chat.reply')"
            @click="emit('reply', row.message)"
          >
            <i class="pi pi-reply" aria-hidden="true" /></button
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
      <p
        v-if="mentionsPhone(row.message.content)"
        class="chat-outside-note"
        :class="{ 'chat-outside-note--sent': row.message.senderId === studentId }"
      >
        {{ t('chat.outsideNote') }}
      </p>
    </template>
    <p v-if="messages.length >= 200" class="chat-muted">{{ t('chat.recent') }}</p>
  </div>
</template>
