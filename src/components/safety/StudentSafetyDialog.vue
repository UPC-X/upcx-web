<script setup lang="ts">
import { watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import Dialog from '@/components/ui/Dialog.vue';
import Textarea from '@/components/ui/Textarea.vue';
import { REPORT_DETAIL_LIMIT, useStudentSafety } from '@/features/safety/useStudentSafety';
import { PERSON_REPORT_REASONS } from '@/services/safetyService';
const visible = defineModel<boolean>({ required: true });
const props = defineProps<{
  student: { id: string; name: string };
  blocked: boolean;
  conversationId?: string;
  messageId?: string;
}>();
const emit = defineEmits<{ blockChange: [blocked: boolean] }>();
const { t } = useI18n();
const {
  reason,
  detail,
  receipt,
  reportError,
  blockError,
  blocked: blockedNow,
  busy,
  reset,
  report,
  toggleBlock,
} = useStudentSafety(
  () => props,
  (value) => emit('blockChange', value),
);
watch(
  visible,
  (open) => {
    if (open) reset();
  },
  { immediate: true },
);
</script>
<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="t('safety.title', { name: student.name })"
    :closable="!busy"
    :close-on-escape="!busy"
    :style="{ width: 'min(560px, calc(100vw - 32px))' }"
  >
    <form class="safety-form" @submit.prevent="report">
      <h3>{{ t('safety.reportTitle') }}</h3>
      <p>{{ t('safety.reportHelp') }}</p>
      <p v-if="messageId" class="safety-reference">{{ t('safety.aboutMessage') }}</p>
      <label for="safety-reason">{{ t('safety.reason') }}</label>
      <select id="safety-reason" v-model="reason" :disabled="busy || !!receipt">
        <option v-for="option in PERSON_REPORT_REASONS" :key="option" :value="option">
          {{ t('safety.reasons.' + option) }}
        </option>
      </select>
      <label for="safety-detail">{{ t('safety.detail') }}</label>
      <Textarea
        id="safety-detail"
        v-model="detail"
        :rows="3"
        :maxlength="REPORT_DETAIL_LIMIT"
        :disabled="busy || !!receipt"
      />
      <p v-if="reportError" role="alert">{{ t(reportError) }}</p>
      <p v-if="receipt" role="status">{{ t('safety.received', { id: receipt }) }}</p>
      <Button type="submit" :label="t('safety.send')" :disabled="busy || !!receipt" />
    </form>
    <section class="safety-block">
      <h3>{{ t('safety.blockTitle') }}</h3>
      <p>
        {{ t(blockedNow ? 'safety.unblockHelp' : 'safety.blockHelp', { name: student.name }) }}
      </p>
      <p v-if="blockError" role="alert">{{ t(blockError) }}</p>
      <Button
        :label="t(blockedNow ? 'safety.unblock' : 'safety.block', { name: student.name })"
        :severity="blockedNow ? 'secondary' : undefined"
        :disabled="busy"
        @click="toggleBlock"
      />
    </section>
  </Dialog>
</template>
