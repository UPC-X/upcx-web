<script setup lang="ts">
import Button from '@/components/ui/Button.vue';
import { useI18n } from 'vue-i18n';
import { ref } from 'vue';
import AuthField from '@/components/auth/AuthField.vue';
import AuthNotice from '@/components/auth/AuthNotice.vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import { useAccess, type AccessMode } from '@/features/auth/useAccess';

const props = defineProps<{ mode: AccessMode }>();
const { t } = useI18n();
const {
  name,
  email,
  password,
  confirmation,
  code,
  accepted,
  busy,
  errors,
  notice,
  state,
  title,
  eyebrow,
  action,
  clearError,
  submit,
} = useAccess(props.mode);
const layout = ref<InstanceType<typeof AuthLayout> | null>(null);
</script>

<template>
  <AuthLayout ref="layout">
    <div class="auth-heading">
      <p class="auth-eyebrow">{{ t(eyebrow) }}</p>
      <h1 id="auth-title" tabindex="-1">{{ t(title) }}</h1>
      <p v-if="state !== 'updated'" class="auth-subtitle">
        {{
          t(
            'auth.' +
              (mode === 'register'
                ? 'registerDescription'
                : mode === 'login'
                  ? 'loginDescription'
                  : 'recoveryDescription'),
          )
        }}
      </p>
    </div>

    <AuthNotice
      v-if="notice"
      :title="t('auth.notices.' + notice + 'Title')"
      :message="t('auth.notices.' + notice)"
      severity="error"
    />
    <RouterLink
      v-if="notice === 'credentials' || notice === 'registered'"
      class="auth-primary-link"
      :to="{ name: 'forgot' }"
      ><i class="pi pi-arrow-right" aria-hidden="true" />{{
        t('auth.recoverAccessLink')
      }}</RouterLink
    >

    <template v-if="state === 'sent'">
      <AuthNotice
        severity="success"
        :title="t('auth.recoverySentTitle')"
        :message="t('auth.recoverySent', { email })"
      />
      <RouterLink class="auth-primary-link" :to="{ name: 'reset' }"
        ><i class="pi pi-arrow-right" aria-hidden="true" />{{ t('auth.enterCode') }}</RouterLink
      >
      <RouterLink class="auth-text-link auth-back" :to="{ name: 'login' }">{{
        t('auth.backLogin')
      }}</RouterLink>
    </template>
    <template v-else-if="state === 'expired'">
      <AuthNotice
        severity="warn"
        :title="t('auth.newCodeTitle')"
        :message="t('auth.codeExpired')"
      />
      <RouterLink class="auth-primary-link" :to="{ name: 'forgot' }"
        ><i class="pi pi-arrow-right" aria-hidden="true" />{{ t('auth.newCode') }}</RouterLink
      >
      <RouterLink class="auth-text-link auth-back" :to="{ name: 'login' }">{{
        t('auth.backLogin')
      }}</RouterLink>
    </template>
    <template v-else-if="state === 'updated'">
      <AuthNotice
        severity="success"
        :title="t('auth.updatedNoticeTitle')"
        :message="t('auth.updatedNotice')"
      />
      <RouterLink class="auth-primary-link" :to="{ name: 'login' }"
        ><i class="pi pi-arrow-right" aria-hidden="true" />{{ t('auth.backLogin') }}</RouterLink
      >
    </template>
    <form v-else class="auth-form" novalidate :aria-busy="busy" @submit.prevent="submit">
      <AuthField
        v-if="mode === 'register'"
        id="name"
        v-model="name"
        :label="t('auth.name')"
        autocomplete="name"
        :maxlength="80"
        :disabled="busy"
        :error="errors.name ? t(errors.name) : ''"
        @edit="clearError('name')"
      />
      <AuthField
        v-if="mode !== 'reset'"
        id="email"
        v-model="email"
        :label="t('auth.email')"
        type="email"
        autocomplete="username"
        inputmode="email"
        :maxlength="254"
        :disabled="busy"
        :hint="mode === 'register' ? t('auth.emailHint') : ''"
        :error="errors.email ? t(errors.email) : ''"
        @edit="clearError('email')"
      />
      <AuthField
        v-if="mode === 'reset'"
        id="code"
        v-model="code"
        :label="t('auth.code')"
        autocomplete="one-time-code"
        inputmode="numeric"
        :maxlength="6"
        :disabled="busy"
        :hint="t('auth.codeHint')"
        :error="errors.code ? t(errors.code) : ''"
        @edit="clearError('code')"
      />
      <AuthField
        v-if="mode !== 'forgot'"
        id="password"
        v-model="password"
        :label="
          t(
            'auth.' +
              (mode === 'register'
                ? 'registerPassword'
                : mode === 'reset'
                  ? 'newPassword'
                  : 'password'),
          )
        "
        type="password"
        :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
        :maxlength="72"
        :disabled="busy"
        :hint="mode === 'register' || mode === 'reset' ? t('auth.passwordHint') : ''"
        :error="errors.password ? t(errors.password) : ''"
        @edit="clearError('password')"
      />
      <AuthField
        v-if="mode === 'reset'"
        id="confirmation"
        v-model="confirmation"
        :label="t('auth.confirmation')"
        type="password"
        autocomplete="new-password"
        :maxlength="72"
        :disabled="busy"
        :hint="t('auth.confirmationHint')"
        :error="errors.confirmation ? t(errors.confirmation) : ''"
        @edit="clearError('confirmation')"
      />
      <div v-if="mode === 'register'" class="auth-consent">
        <div>
          <input
            id="accepted"
            v-model="accepted"
            type="checkbox"
            :disabled="busy"
            :aria-label="t('auth.accept') + ' ' + t('auth.termsSentence')"
            :aria-invalid="errors.accepted ? 'true' : undefined"
            :aria-describedby="errors.accepted ? 'accepted-help' : undefined"
            @change="clearError('accepted')"
          />
          <label for="accepted">{{ t('auth.accept') }}</label>
          <button
            class="auth-resource auth-text-link"
            type="button"
            @click="layout?.openResource('terms')"
          >
            {{ t('auth.termsSentence') }}
          </button>
        </div>
        <p
          v-if="errors.accepted"
          id="accepted-help"
          class="auth-field__help auth-field__help--error"
        >
          {{ t(errors.accepted) }}
        </p>
      </div>
      <RouterLink
        v-if="mode === 'login'"
        class="auth-text-link auth-forgot"
        :to="{ name: 'forgot' }"
        >{{ t('auth.forgotLink') }}</RouterLink
      >
      <RouterLink
        v-if="mode === 'reset'"
        class="auth-text-link auth-forgot"
        :to="{ name: 'forgot' }"
        >{{ t('auth.newCode') }}</RouterLink
      >
      <Button
        class="auth-submit"
        type="submit"
        icon="pi pi-arrow-right"
        :label="busy ? t('auth.sending') : t(action)"
        :loading="busy"
        :disabled="busy"
      />
      <p v-if="mode === 'register'" class="auth-switch">
        {{ t('auth.alreadyRegistered') }}
        <RouterLink class="auth-text-link" :to="{ name: 'login' }">{{
          t('auth.loginLink')
        }}</RouterLink>
      </p>
      <p v-else-if="mode === 'login'" class="auth-switch">
        {{ t('auth.firstVisit') }}
        <RouterLink class="auth-text-link" :to="{ name: 'register' }">{{
          t('auth.registerLink')
        }}</RouterLink>
      </p>
      <RouterLink v-else class="auth-text-link auth-back" :to="{ name: 'login' }">{{
        t('auth.backLogin')
      }}</RouterLink>
    </form>
  </AuthLayout>
</template>
