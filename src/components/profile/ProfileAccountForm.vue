<script setup lang="ts">
import { nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import InputText from '@/components/ui/InputText.vue';
import { campuses } from '@/features/catalog/types';
import {
  PROFILE_CAREER_MAX,
  PROFILE_CYCLE_MAX,
  PROFILE_NAME_MAX,
  useAccountForm,
} from '@/features/profile/useAccountForm';
const { t } = useI18n();
const { draft, errors, saving, saved, failed, save } = useAccountForm();
async function submit() {
  if (await save()) return;
  await nextTick();
  document.querySelector<HTMLElement>('.profile-account-form [aria-invalid="true"]')?.focus();
}
</script>
<template>
  <form class="profile-account-form" novalidate @submit.prevent="submit">
    <h3 class="profile-form-title">{{ t('profile.account') }}</h3>
    <p class="profile-muted">{{ t('profile.accountHelp') }}</p>
    <div class="profile-form-grid">
      <div class="profile-field">
        <label for="profile-name">{{ t('profile.name') }}</label>
        <InputText
          id="profile-name"
          v-model="draft.name"
          autocomplete="name"
          :maxlength="PROFILE_NAME_MAX"
          :aria-invalid="errors.name ? 'true' : undefined"
          :aria-describedby="errors.name ? 'profile-name-error' : undefined"
        />
        <p v-if="errors.name" id="profile-name-error" class="seller-field-error">
          {{ t('profile.fieldErrors.' + errors.name) }}
        </p>
      </div>
      <div class="profile-field">
        <label for="profile-campus">{{ t('profile.campus') }}</label>
        <select id="profile-campus" v-model="draft.campus">
          <option value="">{{ t('profile.noCampus') }}</option>
          <option v-for="campus in campuses" :key="campus" :value="campus">{{ campus }}</option>
        </select>
      </div>
      <div class="profile-field">
        <label for="profile-career">{{ t('profile.career') }}</label>
        <InputText
          id="profile-career"
          v-model="draft.career"
          autocomplete="off"
          :maxlength="PROFILE_CAREER_MAX"
          :aria-invalid="errors.career ? 'true' : undefined"
          :aria-describedby="errors.career ? 'profile-career-error' : undefined"
        />
        <p v-if="errors.career" id="profile-career-error" class="seller-field-error">
          {{ t('profile.fieldErrors.' + errors.career) }}
        </p>
      </div>
      <div class="profile-field">
        <label for="profile-cycle">{{ t('profile.cycle') }}</label>
        <InputText
          id="profile-cycle"
          v-model="draft.cycle"
          autocomplete="off"
          :maxlength="PROFILE_CYCLE_MAX"
          :aria-invalid="errors.cycle ? 'true' : undefined"
          :aria-describedby="errors.cycle ? 'profile-cycle-error' : undefined"
        />
        <p v-if="errors.cycle" id="profile-cycle-error" class="seller-field-error">
          {{ t('profile.fieldErrors.' + errors.cycle) }}
        </p>
      </div>
      <div class="profile-field">
        <label for="profile-phone">{{ t('profile.paymentPhone') }}</label>
        <InputText
          id="profile-phone"
          v-model="draft.paymentPhone"
          type="tel"
          inputmode="tel"
          autocomplete="tel"
          :aria-invalid="errors.paymentPhone ? 'true' : undefined"
          :aria-describedby="
            errors.paymentPhone ? 'profile-phone-help profile-phone-error' : 'profile-phone-help'
          "
        />
        <p id="profile-phone-help" class="profile-field-help">
          {{ t('profile.paymentPhoneHelp') }}
        </p>
        <p v-if="errors.paymentPhone" id="profile-phone-error" class="seller-field-error">
          {{ t('profile.fieldErrors.' + errors.paymentPhone) }}
        </p>
      </div>
    </div>
    <footer class="profile-section-actions">
      <Button type="submit" :label="t('profile.save')" :loading="saving" :disabled="saving" />
      <p v-if="saved" role="status">{{ t('profile.accountSaved') }}</p>
      <p v-if="failed" class="seller-field-error" role="alert">{{ t('profile.saveError') }}</p>
    </footer>
  </form>
</template>
