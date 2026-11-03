<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import Textarea from '@/components/ui/Textarea.vue';
import AppShell from '@/layouts/AppShell.vue';
import AuthField from '@/components/auth/AuthField.vue';
import { useSupportTicket } from '@/features/support/useSupportTicket';
import { currentStudent, restoreSession } from '@/services/authService';
import { ApiError } from '@/services/apiClient';
import { supportService, type SupportTicket } from '@/services/supportService';
import { installSupportMessages } from '@/i18n/supportMessages';
import '@/assets/styles/information.css';
import '@/assets/styles/support.css';
installSupportMessages();
const { t, locale } = useI18n();
const { email, subject, body, errors, receipt, submitting, failed, retryAt, requestId, submit } =
  useSupportTicket();
const restoring = ref(true),
  sessionFailed = ref(false),
  historyFailed = ref(false);
const historyLoading = ref(false),
  tickets = ref<SupportTicket[]>([]),
  total = ref(0);
const now = ref(Date.now());
const remaining = computed(() => Math.max(0, Math.ceil((retryAt.value - now.value) / 1000)));
const clock = setInterval(() => (now.value = Date.now()), 1000);
let disposed = false;
let historyController: AbortController | undefined;
async function loadHistory(append = false) {
  if (!currentStudent.value || historyLoading.value) return;
  historyController = new AbortController();
  historyLoading.value = true;
  historyFailed.value = false;
  try {
    const page = await supportService.list(
      append ? tickets.value.length : 0,
      historyController.signal,
    );
    if (disposed) return;
    tickets.value = append ? [...tickets.value, ...page.data] : page.data;
    total.value = page.total ?? tickets.value.length;
  } catch {
    if (!disposed) historyFailed.value = true;
  } finally {
    if (!disposed) historyLoading.value = false;
  }
}
async function recoverSession() {
  restoring.value = true;
  sessionFailed.value = false;
  try {
    await restoreSession(true);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) sessionFailed.value = true;
  } finally {
    if (!disposed) restoring.value = false;
  }
  if (!disposed && currentStudent.value) await loadHistory();
}
async function sendTicket() {
  const first = await submit();
  if (disposed) return;
  await nextTick();
  document.getElementById(first ? 'support-ticket-' + first : 'support-ticket-title')?.focus();
  if (receipt.value && currentStudent.value) await loadHistory();
}
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
onMounted(() => void recoverSession());
onScopeDispose(() => {
  disposed = true;
  clearInterval(clock);
  historyController?.abort();
  tickets.value = [];
});
</script>
<template>
  <AppShell public-page>
    <section class="preview-heading information-heading">
      <p class="preview-eyebrow">{{ t('support.eyebrow') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('support.title') }}</h1>
      <p>{{ t('support.subtitle') }}</p>
    </section>
    <p v-if="restoring" role="status">{{ t('support.loadingSession') }}</p>
    <section v-else-if="sessionFailed" class="information-card" role="alert">
      <p>{{ t('support.sessionError') }}</p>
      <Button :label="t('support.retry')" @click="recoverSession" />
    </section>
    <template v-else>
      <section
        v-if="receipt"
        class="information-card support-prepared"
        aria-labelledby="support-ticket-title"
      >
        <h2 id="support-ticket-title" tabindex="-1">{{ t('support.ticketReceived') }}</h2>
        <p>
          {{
            t('support.ticketReceivedText', {
              id: receipt.id,
              status: t('support.ticketStatus.' + receipt.status),
            })
          }}
        </p>
        <p v-if="!currentStudent">{{ t('support.guestReceipt') }}</p>
        <Button
          :label="t('support.another')"
          severity="secondary"
          @click="
            receipt = null;
            subject = '';
            body = '';
          "
        />
      </section>
      <form
        v-else
        class="information-card support-form"
        novalidate
        autocomplete="off"
        @submit.prevent="sendTicket"
      >
        <h2>{{ t('support.ticketTitle') }}</h2>
        <AuthField
          v-if="!currentStudent"
          id="support-ticket-email"
          v-model="email"
          type="email"
          inputmode="email"
          autocomplete="email"
          :label="t('support.email')"
          :hint="t('support.emailHint')"
          :maxlength="254"
          :error="errors.email ? t(errors.email) : ''"
          @edit="errors.email = undefined"
        />
        <AuthField
          id="support-ticket-subject"
          v-model="subject"
          :label="t('support.ticketSubject')"
          :hint="t('support.ticketSubjectHint')"
          :error="errors.subject ? t(errors.subject) : ''"
          :maxlength="100"
          @edit="errors.subject = undefined"
        />
        <label for="support-ticket-body">{{ t('support.ticketBody') }}</label>
        <Textarea
          id="support-ticket-body"
          v-model="body"
          :rows="8"
          :maxlength="2000"
          :aria-invalid="!!errors.body"
          aria-describedby="support-ticket-body-error"
          @input="errors.body = undefined"
        />
        <p v-if="errors.body" id="support-ticket-body-error" role="alert">{{ t(errors.body) }}</p>
        <div id="support-ticket-status" tabindex="-1" role="alert">
          <p v-if="failed">{{ t('support.ticketError') }}</p>
          <p v-if="remaining">{{ t('support.retryAfter', { seconds: remaining }) }}</p>
          <p v-if="requestId">{{ t('support.requestId', { id: requestId }) }}</p>
        </div>
        <p class="information-muted">{{ t('support.storageNotice') }}</p>
        <RouterLink :to="{ name: 'terms', hash: '#privacidad' }">{{
          t('support.privacy')
        }}</RouterLink>
        <Button
          type="submit"
          :label="t(submitting ? 'support.ticketSending' : 'support.ticketSend')"
          :disabled="submitting || remaining > 0"
          :loading="submitting"
        />
      </form>
      <section
        v-if="currentStudent"
        class="information-card"
        aria-labelledby="support-history-title"
      >
        <h2 id="support-history-title">{{ t('support.historyTitle') }}</h2>
        <Button
          :label="t('support.refresh')"
          severity="secondary"
          :disabled="historyLoading"
          @click="loadHistory()"
        />
        <p v-if="historyLoading" role="status">{{ t('support.loading') }}</p>
        <p v-if="historyFailed" role="alert">{{ t('support.historyError') }}</p>
        <p v-if="!historyLoading && !historyFailed && !tickets.length">
          {{ t('support.historyEmpty') }}
        </p>
        <article v-for="ticket in tickets" :key="ticket.id" class="support-ticket-history">
          <h3>{{ ticket.subject }}</h3>
          <p>
            {{
              t('support.ticketReceivedText', {
                id: ticket.id,
                status: t('support.ticketStatus.' + ticket.status),
              })
            }}
          </p>
          <time :datetime="ticket.created_at">{{ date(ticket.created_at) }}</time>
          <p class="support-ticket-body">{{ ticket.body }}</p>
        </article>
        <Button
          v-if="tickets.length < total"
          :label="t('support.more')"
          severity="secondary"
          :disabled="historyLoading"
          @click="loadHistory(true)"
        />
      </section>
    </template>
    <aside class="preview-safety">
      <i class="pi pi-shield" aria-hidden="true" />
      <div>
        <strong>{{ t('support.safetyTitle') }}</strong>
        <p>{{ t('support.safetyText') }}</p>
      </div>
    </aside>
  </AppShell>
</template>
