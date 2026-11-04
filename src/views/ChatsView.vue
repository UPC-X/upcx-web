<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import Textarea from '@/components/ui/Textarea.vue';
import Dialog from '@/components/ui/Dialog.vue';
import { PAYMENT_PHONE } from '@/features/profile/useAccountForm';
import AppShell from '@/layouts/AppShell.vue';
import ConversationHistory from '@/components/chats/ConversationHistory.vue';
import ConversationContext from '@/components/chats/ConversationContext.vue';
import { currentStudent } from '@/services/authService';
import { useInbox } from '@/features/chats/useInbox';
import { MESSAGE_LIMIT, useConversation } from '@/features/chats/useConversation';
import { participantId, participantName } from '@/types/chat';
import StudentSafetyDialog from '@/components/safety/StudentSafetyDialog.vue';
import { installChatMessages } from '@/i18n/chatMessages';
import '@/assets/styles/chats.css';
import '@/assets/styles/deals.css';
import DealPanel from '@/components/deals/DealPanel.vue';
import DealHistory from '@/components/deals/DealHistory.vue';
import { useDeal } from '@/features/deals/useDeal';
import { installDealMessages } from '@/i18n/dealMessages';
import { installApiErrorMessages } from '@/i18n/apiErrorMessages';
import PaymentEvidencePanel from '@/components/paymentEvidences/PaymentEvidencePanel.vue';
import { usePaymentEvidences } from '@/features/paymentEvidences/usePaymentEvidences';
import { installPaymentEvidenceMessages } from '@/i18n/paymentEvidenceMessages';
import '@/assets/styles/payment-evidences.css';
import CloseoutPanel from '@/components/closeout/CloseoutPanel.vue';
import { useCloseout } from '@/features/closeout/useCloseout';
import { installCloseoutMessages } from '@/i18n/closeoutMessages';
import '@/assets/styles/closeout.css';
installApiErrorMessages();
installCloseoutMessages();
installPaymentEvidenceMessages();
installDealMessages();
installChatMessages();
const { t, locale } = useI18n();
const route = useRoute();
const id = String(route.params.id ?? '');
const studentId = currentStudent.value?.id ?? '';
const inbox = useInbox(() => ({
  ...(typeof route.query.listing_id === 'string' ? { listing_id: route.query.listing_id } : {}),
}));
const { conversations, loading: inboxLoading, error: inboxError, more, unreadOnly } = inbox;
const chat = useConversation(id, studentId, () => {
  if (!isAgreement.value && !isEvidence.value && !isCloseout.value) void inbox.load();
});
const agreement = useDeal(chat, studentId);
const isAgreement = computed(() => route.name === 'conversation-deal');
// Closeout and evidence pages may name an earlier deal of the conversation with ?acuerdo=.
const selectedDeal = computed(() =>
  typeof route.query.acuerdo === 'string' ? route.query.acuerdo : '',
);
const closeout = useCloseout(chat, studentId, selectedDeal);
const isCloseout = computed(() => route.name === 'conversation-closeout');
const isEvidence = computed(() => route.name === 'conversation-evidences');
const evidence = usePaymentEvidences(chat, studentId, isEvidence, selectedDeal);
const {
  conversation,
  loading,
  sending,
  error,
  sendError,
  failedContent,
  sendRefusal,
  draft,
  load,
  send,
  dispose,
  mutating,
} = chat;
const otherName = computed(() =>
  conversation.value ? participantName(conversation.value, studentId) : '',
);
const safetyOpen = ref(false),
  reportedMessage = ref('');
function openSafety(messageId = '') {
  reportedMessage.value = messageId;
  safetyOpen.value = true;
}
const sharePhoneDialog = ref(false);
const sellerCanShare = computed(() => conversation.value?.sellerId === studentId);
const paymentPhone = computed(() => currentStudent.value?.payment_phone?.trim() ?? '');
const validPaymentPhone = computed(() => PAYMENT_PHONE.test(paymentPhone.value));
async function sharePaymentPhone() {
  if (!sellerCanShare.value || !validPaymentPhone.value) return;
  if (await send(t('chat.paymentPhoneMessage', { phone: paymentPhone.value }))) {
    sharePhoneDialog.value = false;
    void inbox.load();
  }
}
const canSend = computed(
  () =>
    !!conversation.value &&
    !!draft.value.trim() &&
    draft.value.trim().length <= MESSAGE_LIMIT &&
    !sending.value &&
    !mutating.value,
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
watch(
  () => route.query.listing_id,
  () => void inbox.load(),
);
watch(currentStudent, (student) => {
  if (student?.id !== studentId) dispose();
});
onMounted(() => {
  if (!isAgreement.value && !isEvidence.value && !isCloseout.value) void inbox.load();
  if (id) void load();
});
</script>
<template>
  <AppShell>
    <section class="preview-heading chat-heading">
      <p class="preview-eyebrow">
        {{
          t(
            isCloseout
              ? 'closeout.eyebrow'
              : isEvidence
                ? 'evidence.eyebrow'
                : isAgreement
                  ? 'deal.eyebrow'
                  : 'preview.chats',
          )
        }}
      </p>
      <h1 id="page-title" tabindex="-1">
        {{
          t(
            isCloseout
              ? closeout.deal.value?.status === 'completed'
                ? 'closeout.reviewTitle'
                : 'closeout.title'
              : isEvidence
                ? 'evidence.title'
                : isAgreement
                  ? 'deal.title'
                  : 'chat.title',
          )
        }}
      </h1>
      <p v-if="!isCloseout || conversation">
        {{
          isCloseout
            ? t('closeout.context', {
                title: conversation?.title ?? '',
                point: closeout.deal.value?.meetingPoint ?? '',
                campus: closeout.deal.value?.campus ?? '',
              })
            : isEvidence
              ? t('evidence.subtitle')
              : isAgreement
                ? t('deal.context', { title: conversation?.title ?? '' })
                : t('chat.subtitle')
        }}
      </p>
    </section>
    <template v-if="isAgreement || isEvidence || isCloseout">
      <p v-if="loading && !conversation" role="status">{{ t('market.loading') }}</p>
      <div v-else-if="!conversation && error !== null" class="preview-empty" role="alert">
        <p>{{ errorMessage }}</p>
        <Button
          v-if="![401, 403, 404].includes(error)"
          :label="t('market.retry')"
          @click="load()"
        /><RouterLink :to="{ name: 'chats' }">{{ t('chat.back') }}</RouterLink>
      </div>
      <p v-if="conversation && error !== null" role="alert" class="deal-warning">
        {{ t('chat.pollError') }}
      </p>
      <div v-if="conversation" class="deal-layout">
        <CloseoutPanel
          v-if="isCloseout"
          :state="closeout"
          :conversation="conversation"
          :student-id="studentId"
        /><PaymentEvidencePanel
          v-else-if="isEvidence"
          :state="evidence"
          :conversation="conversation"
          :student-id="studentId"
        />
        <div v-else class="deal-main">
          <DealPanel :state="agreement" :conversation="conversation" :student-id="studentId" />
          <DealHistory :conversation="conversation" :student-id="studentId" />
        </div>
        <ConversationContext :conversation="conversation" :participant="otherName"
          ><RouterLink
            v-if="(isEvidence || isCloseout) && conversation.deal"
            class="preview-link-button deal-context-action"
            :to="{ name: 'conversation-deal', params: { id } }"
            >{{ t('deal.view') }}</RouterLink
          ><RouterLink
            v-if="isCloseout && conversation.deal"
            class="preview-link-button deal-context-action"
            :to="{ name: 'conversation-evidences', params: { id } }"
            >{{ t('evidence.link') }}</RouterLink
          ></ConversationContext
        >
      </div>
    </template>
    <div v-else class="chat-workspace" :class="{ 'chat-workspace--selected': !!id }">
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
        <label class="chat-unread-filter"
          ><input v-model="unreadOnly" type="checkbox" /> {{ t('chat.unreadOnly') }}</label
        >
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
              <span v-if="row.unreadCount > 0" class="preview-trust-badge">{{
                t('chat.unreadCount', { count: row.unreadCount })
              }}</span>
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
            <Button
              class="chat-safety-action"
              :label="t('safety.action')"
              icon="pi pi-flag"
              severity="secondary"
              text
              size="small"
              @click="openSafety()"
            />
          </header>
          <p v-if="error !== null" class="chat-notice" role="alert">
            {{ t('chat.pollError') }} <Button :label="t('market.retry')" text @click="load(true)" />
          </p>
          <div v-if="conversation.deal" class="deal-chat-notice">
            <strong>{{ t('deal.states.' + conversation.deal.status) }}</strong>
            <p v-if="conversation.deal.holdsReservation">{{ t('deal.reserved') }}</p>
            <RouterLink :to="{ name: 'conversation-deal', params: { id } }">{{
              t('deal.view')
            }}</RouterLink>
          </div>
          <ConversationHistory
            :messages="conversation.messages"
            :student-id="studentId"
            :other-name="otherName"
            @report="openSafety"
          />
          <div v-if="sendError" class="chat-send-error" role="alert">
            <p>{{ t(sendRefusal ? 'api.' + sendRefusal : 'chat.sendError') }}</p>
            <blockquote>{{ failedContent }}</blockquote>
            <template v-if="!sendRefusal">
              <strong>{{ t('chat.failed') }}</strong
              ><Button :label="t('chat.retrySend')" text :disabled="sending" @click="retrySend" />
            </template>
          </div>
          <div v-if="conversation.contactClosed" class="chat-closed" role="status">
            <p>
              {{
                t(conversation.blockedByMe ? 'safety.closedByMe' : 'safety.closed', {
                  name: otherName,
                })
              }}
            </p>
            <Button
              v-if="conversation.blockedByMe"
              :label="t('safety.manageBlock')"
              severity="secondary"
              text
              @click="openSafety()"
            />
          </div>
          <form v-else class="chat-composer" @submit.prevent="submit">
            <template v-if="sellerCanShare">
              <Button
                v-if="validPaymentPhone"
                :label="t('chat.sharePaymentPhone')"
                severity="secondary"
                :disabled="sending || mutating"
                @click="sharePhoneDialog = true"
              />
              <RouterLink v-else :to="{ name: 'profile', query: { section: 'preferencias' } }">{{
                t('chat.configurePaymentPhone')
              }}</RouterLink>
            </template>
            <label class="preview-sr-only" for="chat-message">{{ t('chat.message') }}</label>
            <div class="chat-composer-row">
              <Textarea
                id="chat-message"
                v-model="draft"
                rows="2"
                :maxlength="MESSAGE_LIMIT"
                :placeholder="t('chat.message')"
                :disabled="sending || mutating"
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
      <ConversationContext v-if="id && conversation" :conversation="conversation"
        ><RouterLink
          v-if="conversation.deal || agreement.canPropose.value"
          class="preview-link-button deal-context-action"
          :to="{ name: 'conversation-deal', params: { id } }"
          >{{ t(agreement.canPropose.value ? 'deal.coordinate' : 'deal.view') }}</RouterLink
        ><RouterLink
          v-if="conversation.deal"
          class="preview-link-button deal-context-action"
          :to="{ name: 'conversation-evidences', params: { id } }"
          >{{ t('evidence.link') }}</RouterLink
        ><RouterLink
          v-if="conversation.deal && !isCloseout"
          class="preview-link-button deal-context-action"
          :to="{ name: 'conversation-closeout', params: { id } }"
          >{{ t('closeout.link') }}</RouterLink
        ></ConversationContext
      >
    </div>
    <StudentSafetyDialog
      v-if="conversation"
      v-model="safetyOpen"
      :student="{ id: participantId(conversation, studentId), name: otherName }"
      :blocked="conversation.blockedByMe"
      :conversation-id="conversation.id"
      :message-id="reportedMessage"
      @block-change="load(true)"
    />
    <Dialog
      v-model:visible="sharePhoneDialog"
      modal
      :header="t('chat.sharePaymentPhone')"
      :style="{ width: 'min(92vw, 32rem)' }"
    >
      <p>
        {{
          t('chat.sharePaymentPhoneConfirm', {
            phone: validPaymentPhone ? paymentPhone : '',
            name: otherName,
          })
        }}
      </p>
      <p>{{ t('chat.paymentDescription') }}</p>
      <p v-if="sendError" role="alert">{{ t('chat.sendError') }}</p>
      <template #footer>
        <Button
          :label="t('chat.cancelShare')"
          severity="secondary"
          :disabled="sending"
          @click="sharePhoneDialog = false"
        />
        <Button
          :label="t('chat.sharePaymentPhone')"
          :disabled="!validPaymentPhone || sending || mutating"
          :loading="sending"
          @click="sharePaymentPhone"
        />
      </template>
    </Dialog>
  </AppShell>
</template>
