<script setup lang="ts">
import { nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Textarea from 'primevue/textarea';
import AppShell from '@/layouts/AppShell.vue';
import AuthField from '@/components/auth/AuthField.vue';
import AuthNotice from '@/components/auth/AuthNotice.vue';
import { useSupportContact } from '@/features/support/useSupportContact';
import { useSupportTicket } from '@/features/support/useSupportTicket';
import { currentStudent } from '@/services/authService';
import { SUPPORT_LIMITS } from '@/features/support/supportContact';
import { SUPPORT_EMAIL } from '@/i18n/helpTermsMessages';
import { installSupportMessages } from '@/i18n/supportMessages';
import '@/assets/styles/information.css';
import '@/assets/styles/support.css';
installSupportMessages();
const { t } = useI18n();
const {
  subject: ticketSubject,
  body: ticketBody,
  errors: ticketErrors,
  receipt: ticketReceipt,
  submitting: ticketSubmitting,
  failed: ticketFailed,
  submit: submitTicket,
} = useSupportTicket();
const { draft, errors, prepared, mail, copying, copyState, prepare, edit, clearError, copy } =
  useSupportContact(() => ({
    to: t('support.to'),
    subject: t('support.mailSubject'),
    name: t('support.mailName'),
    replyEmail: t('support.replyEmail'),
    description: t('support.mailDescription'),
  }));
async function sendTicket() {
  const first = await submitTicket();
  await nextTick();
  document.getElementById(first ? 'support-ticket-' + first : 'support-ticket-title')?.focus();
}
async function submit() {
  const first = prepare();
  await nextTick();
  document.getElementById(first ? 'support-' + first : 'support-prepared-title')?.focus();
}
function selectMessage() {
  (document.getElementById('support-preview') as HTMLTextAreaElement | null)?.select();
}
async function copyMessage() {
  await copy();
  if (copyState.value === 'manual') {
    await nextTick();
    selectMessage();
  }
}
async function editMessage() {
  edit();
  await nextTick();
  document.getElementById('support-email')?.focus();
}
</script>
<template>
  <AppShell public-page>
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'catalog' }">{{ t('preview.marketplace') }}</RouterLink> /
      {{ t('information.support') }}
    </p>
    <section class="preview-heading information-heading">
      <p class="preview-eyebrow">{{ t('support.eyebrow') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('support.title') }}</h1>
      <p>{{ t('support.subtitle') }}</p>
    </section>
    <section
      v-if="currentStudent && ticketReceipt"
      class="information-card support-prepared"
      aria-labelledby="support-ticket-title"
    >
      <h2 id="support-ticket-title" tabindex="-1">{{ t('support.ticketReceived') }}</h2>
      <p>
        {{
          t('support.ticketReceivedText', {
            id: ticketReceipt.id,
            status: t('support.ticketStatus.' + ticketReceipt.status),
          })
        }}
      </p>
      <RouterLink class="preview-link-button" :to="{ name: 'help' }">{{
        t('support.back')
      }}</RouterLink>
    </section>
    <form
      v-else-if="currentStudent"
      class="information-card support-form"
      novalidate
      autocomplete="off"
      @submit.prevent="sendTicket"
    >
      <h2>{{ t('support.ticketTitle') }}</h2>
      <p v-if="ticketFailed" role="alert">{{ t('support.ticketError') }}</p>
      <AuthField
        id="support-ticket-subject"
        v-model="ticketSubject"
        :label="t('support.ticketSubject')"
        :hint="t('support.ticketSubjectHint')"
        :error="ticketErrors.subject ? t(ticketErrors.subject) : ''"
        :maxlength="100"
        @update:model-value="ticketErrors.subject = undefined"
      />
      <label for="support-ticket-body">{{ t('support.ticketBody') }}</label>
      <Textarea
        id="support-ticket-body"
        v-model="ticketBody"
        :rows="8"
        :maxlength="2000"
        @update:model-value="ticketErrors.body = undefined"
      />
      <p v-if="ticketErrors.body" role="alert">{{ t(ticketErrors.body) }}</p>
      <Button
        type="submit"
        :label="t(ticketSubmitting ? 'support.ticketSending' : 'support.ticketSend')"
        :disabled="ticketSubmitting"
        :loading="ticketSubmitting"
      />
    </form>
    <section
      v-else-if="prepared && mail"
      class="information-card support-prepared"
      aria-labelledby="support-prepared-title"
    >
      <h2 id="support-prepared-title" tabindex="-1">{{ t('support.preparedTitle') }}</h2>
      <p>{{ t('support.preparedText') }}</p>
      <label for="support-preview">{{ t('support.preview') }}</label>
      <Textarea
        id="support-preview"
        :model-value="mail.text"
        readonly
        :rows="12"
        autocomplete="off"
        spellcheck="false"
      />
      <p class="information-muted">{{ t('support.alternative') }}</p>
      <p v-if="copyState !== 'idle'" role="status">
        {{ t('support.' + (copyState === 'copied' ? 'copied' : 'manual')) }}
      </p>
      <div class="support-actions">
        <a class="preview-link-button support-primary" :href="mail.url"
          ><i class="pi pi-envelope" aria-hidden="true" />{{ t('support.open') }}</a
        >
        <Button
          :label="t(copying ? 'support.copying' : 'support.copy')"
          icon="pi pi-copy"
          severity="secondary"
          :disabled="copying"
          :loading="copying"
          @click="copyMessage"
        />
        <Button
          v-if="copyState === 'manual'"
          :label="t('support.select')"
          severity="secondary"
          @click="selectMessage"
        />
        <Button
          :label="t('support.edit')"
          severity="secondary"
          :disabled="copying"
          @click="editMessage"
        />
        <RouterLink class="preview-link-button" :to="{ name: 'help' }">{{
          t('support.back')
        }}</RouterLink>
      </div>
    </section>
    <div v-else class="help-layout support-layout">
      <form
        class="information-card support-form"
        novalidate
        autocomplete="off"
        @submit.prevent="submit"
      >
        <h2>{{ t('support.formTitle') }}</h2>
        <AuthNotice
          v-if="Object.keys(errors).length"
          :title="t('support.validationTitle')"
          :message="t('support.validationText')"
        />
        <div class="auth-field">
          <label for="support-name">{{ t('support.name') }}</label>
          <InputText
            id="support-name"
            v-model="draft.name"
            :maxlength="SUPPORT_LIMITS.name"
            autocomplete="off"
            :invalid="!!errors.name"
            :aria-invalid="errors.name ? 'true' : undefined"
            aria-describedby="support-name-help"
            @input="clearError('name')"
          />
          <p
            id="support-name-help"
            class="auth-field__help"
            :class="{ 'auth-field__help--error': errors.name }"
          >
            {{ t(errors.name ?? 'support.nameHint') }}
          </p>
        </div>
        <AuthField
          id="support-email"
          v-model="draft.email"
          type="email"
          inputmode="email"
          autocomplete="off"
          :label="t('support.email')"
          :maxlength="SUPPORT_LIMITS.email"
          :hint="t('support.emailHint')"
          :error="errors.email ? t(errors.email) : ''"
          @edit="clearError('email')"
        />
        <AuthField
          id="support-subject"
          v-model="draft.subject"
          autocomplete="off"
          :label="t('support.subject')"
          :maxlength="SUPPORT_LIMITS.subject"
          :hint="t('support.subjectHint')"
          :error="errors.subject ? t(errors.subject) : ''"
          @edit="clearError('subject')"
        />
        <div class="auth-field">
          <label for="support-description">{{ t('support.description') }}</label>
          <Textarea
            id="support-description"
            v-model="draft.description"
            required
            :rows="5"
            :maxlength="SUPPORT_LIMITS.description"
            autocomplete="off"
            :invalid="!!errors.description"
            :aria-invalid="errors.description ? 'true' : undefined"
            aria-describedby="support-description-help"
            @input="clearError('description')"
          />
          <p
            id="support-description-help"
            class="auth-field__help"
            :class="{ 'auth-field__help--error': errors.description }"
          >
            {{ t(errors.description ?? 'support.descriptionHint') }}
          </p>
        </div>
        <p class="information-muted">{{ t('support.noStorage') }}</p>
        <RouterLink
          :to="{ name: 'terms', hash: '#privacidad' }"
          target="_blank"
          rel="noopener noreferrer"
          >{{ t('support.privacy') }}</RouterLink
        >
        <div class="support-actions">
          <RouterLink class="preview-link-button" :to="{ name: 'help' }">{{
            t('support.back')
          }}</RouterLink>
          <Button type="submit" :label="t('support.prepare')" icon="pi pi-envelope" />
        </div>
      </form>
      <aside class="information-card help-support">
        <p class="preview-eyebrow">RichStudent · UPC-X</p>
        <h2>{{ t('support.adviceTitle') }}</h2>
        <p>{{ t('support.adviceText') }}</p>
        <a class="information-email" :href="'mailto:' + SUPPORT_EMAIL">{{ SUPPORT_EMAIL }}</a>
        <aside class="preview-safety">
          <i class="pi pi-shield" aria-hidden="true" />
          <div>
            <strong>{{ t('support.safetyTitle') }}</strong>
            <p>{{ t('support.safetyText') }}</p>
          </div>
        </aside>
        <RouterLink class="preview-link-button" :to="{ name: 'help' }">{{
          t('support.faq')
        }}</RouterLink>
      </aside>
    </div>
  </AppShell>
</template>
