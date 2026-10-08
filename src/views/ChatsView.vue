<script setup lang="ts">
import { computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import Button from 'primevue/button';
import Textarea from 'primevue/textarea';
import AppShell from '@/layouts/AppShell.vue';
import ConversationHistory from '@/components/chats/ConversationHistory.vue';
import ConversationContext from '@/components/chats/ConversationContext.vue';
import { currentStudent } from '@/services/authService';
import { useInbox } from '@/features/chats/useInbox';
import { MESSAGE_LIMIT, useConversation } from '@/features/chats/useConversation';
import { participantName } from '@/types/chat';
import { installChatMessages } from '@/i18n/chatMessages';
import '@/assets/styles/chats.css';
installChatMessages();
const { t, locale } = useI18n();
const route = useRoute();
const id = String(route.params.id ?? '');
const studentId = currentStudent.value?.id ?? '';
const inbox = useInbox();
const { conversations, loading: inboxLoading, error: inboxError, more } = inbox;
const {
  conversation,
  loading,
  sending,
  error,
  sendError,
  failedContent,
  draft,
  load,
  send,
  dispose,
} = useConversation(id, studentId);
const otherName = computed(() =>
  conversation.value ? participantName(conversation.value, studentId) : '',
);
const canSend = computed(
  () =>
    !!conversation.value &&
    !!draft.value.trim() &&
    draft.value.trim().length <= MESSAGE_LIMIT &&
    !sending.value,
);
const errorMessage = computed(() =>
  t(
    error.value === 403
      ? 'chat.forbidden'
      : error.value === 404
        ? 'chat.notFound'
        : error.value === 401
          ? 'chat.unauthorized'
          : 'chat.loadError',
  ),
);
function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');
}
function activity(date: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(date));
}
async function submit() {
  if (await send()) void inbox.load();
}
async function retrySend() {
  draft.value = failedContent.value;
  await submit();
}
watch(currentStudent, (student) => {
  if (student?.id !== studentId) dispose();
});
onMounted(() => {
  void inbox.load();
  if (id) void load();
});
</script>
<template>
  <AppShell>
    <section class="preview-heading chat-heading">
      <p class="preview-eyebrow">{{ t('preview.chats') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('chat.title') }}</h1>
      <p>{{ t('chat.subtitle') }}</p>
    </section>
    <div class="chat-workspace" :class="{ 'chat-workspace--selected': !!id }">
      <aside class="chat-inbox" :aria-label="t('chat.inbox')">
        <header>
          <h2>{{ t('chat.inbox') }}</h2>
          <Button
            icon="pi pi-refresh"
            text
            rounded
            :aria-label="t('chat.refresh')"
            :disabled="inboxLoading"
            @click="inbox.load()"
          />
        </header>
        <p v-if="inboxLoading && !conversations.length" role="status" class="chat-state">
          {{ t('market.loading') }}
        </p>
        <div v-if="inboxError" role="alert" class="chat-state">
          <p>{{ t('market.loadError') }}</p>
          <Button :label="t('market.retry')" severity="secondary" @click="inbox.load()" />
        </div>
        <div v-if="!inboxLoading && !inboxError && !conversations.length" class="chat-empty">
          <i class="pi pi-comments" aria-hidden="true" />
          <h3>{{ t('chat.empty') }}</h3>
          <p>{{ t('chat.emptyDescription') }}</p>
          <RouterLink class="preview-link-button" :to="{ name: 'catalog' }">{{
            t('chat.explore')
          }}</RouterLink>
        </div>
        <nav :aria-label="t('chat.inbox')">
          <RouterLink
            v-for="row in conversations"
            :key="row.id"
            class="chat-inbox-item"
            :class="{ 'chat-inbox-item--active': row.id === id }"
            :aria-current="row.id === id ? 'page' : undefined"
            :to="{ name: 'conversation', params: { id: row.id } }"
          >
            <span class="preview-avatar" aria-hidden="true">{{
              initials(participantName(row, studentId))
            }}</span>
            <div>
              <strong>{{ participantName(row, studentId) }}</strong>
              <p>{{ row.title }}</p>
              <small>{{ t('chat.activity', { date: activity(row.lastActivityAt) }) }}</small>
            </div>
          </RouterLink>
        </nav>
        <Button
          v-if="more"
          class="chat-more"
          :label="t('market.more')"
          severity="secondary"
          :loading="inboxLoading"
          :disabled="inboxLoading"
          @click="inbox.load(true)"
        />
      </aside>
      <section
        class="chat-panel"
        :aria-label="id ? otherName || t('preview.chats') : t('chat.select')"
      >
        <RouterLink v-if="id" class="chat-back" :to="{ name: 'chats' }"
          ><i class="pi pi-arrow-left" aria-hidden="true" />{{ t('chat.back') }}</RouterLink
        >
        <div v-if="!id" class="chat-selection">
          <i class="pi pi-comments" aria-hidden="true" />
          <h2>{{ t('chat.select') }}</h2>
          <p>{{ t('chat.selectDescription') }}</p>
        </div>
        <p v-else-if="loading && !conversation" class="chat-state" role="status">
          {{ t('market.loading') }}
        </p>
        <div v-else-if="!conversation && error !== null" class="chat-state" role="alert">
          <p>{{ errorMessage }}</p>
          <Button
            v-if="![401, 403, 404].includes(error)"
            :label="t('market.retry')"
            @click="load()"
          />
        </div>
        <template v-if="conversation">
          <header class="chat-conversation-header">
            <span class="preview-avatar" aria-hidden="true">{{ initials(otherName) }}</span>
            <div>
              <h2>{{ otherName }}</h2>
              <p>{{ conversation.title }}</p>
            </div>
            <RouterLink :to="{ name: 'listing', params: { id: conversation.listingId } }"
              >{{ t('chat.viewListing') }}<i class="pi pi-arrow-up-right" aria-hidden="true"
            /></RouterLink>
          </header>
          <p v-if="error !== null" class="chat-notice" role="alert">
            {{ t('chat.pollError') }} <Button :label="t('market.retry')" text @click="load(true)" />
          </p>
          <ConversationHistory
            :messages="conversation.messages"
            :student-id="studentId"
            :other-name="otherName"
          />
          <div v-if="sendError" class="chat-send-error" role="alert">
            <p>{{ t('chat.sendError') }}</p>
            <blockquote>{{ failedContent }}</blockquote>
            <strong>{{ t('chat.failed') }}</strong
            ><Button :label="t('chat.retrySend')" text :disabled="sending" @click="retrySend" />
          </div>
          <form class="chat-composer" @submit.prevent="submit">
            <label class="preview-sr-only" for="chat-message">{{ t('chat.message') }}</label>
            <div class="chat-composer-row">
              <Textarea
                id="chat-message"
                v-model="draft"
                rows="2"
                :maxlength="MESSAGE_LIMIT"
                :placeholder="t('chat.message')"
                :disabled="sending"
                aria-describedby="chat-message-limit"
                @keydown.ctrl.enter.prevent="submit"
              /><Button
                type="submit"
                :label="t(sending ? 'chat.sending' : 'chat.send')"
                icon="pi pi-send"
                :disabled="!canSend"
                :loading="sending"
              />
            </div>
            <p id="chat-message-limit">{{ t('chat.limit', { count: MESSAGE_LIMIT }) }}</p>
          </form>
        </template>
      </section>
      <ConversationContext v-if="id && conversation" :conversation="conversation" />
    </div>
  </AppShell>
</template>
