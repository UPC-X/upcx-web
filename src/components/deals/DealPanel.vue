<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import InputText from '@/components/ui/InputText.vue';
import Textarea from '@/components/ui/Textarea.vue';
import Dialog from '@/components/ui/Dialog.vue';
import { campuses } from '@/features/catalog/types';
import type { useDeal } from '@/features/deals/useDeal';
import { CANCEL_REASON_LIMIT } from '@/features/deals/validation';
import { closingStep, dealActor } from '@/features/deals/dealSteps';
import { apiErrorKey } from '@/i18n/apiErrorMessages';
import { participantName, type Conversation } from '@/types/chat';
import DealSteps from './DealSteps.vue';
import { metaService, type MarketplaceMeta } from '@/services/metaService';
const props = defineProps<{
  state: ReturnType<typeof useDeal>;
  conversation: Conversation;
  studentId: string;
}>();
const { t, locale } = useI18n();
const meta = ref<MarketplaceMeta | null>(null);
const metaFailed = ref(false);
let metaController: AbortController | undefined;
async function loadMeta() {
  metaController?.abort();
  const controller = new AbortController();
  metaController = controller;
  metaFailed.value = false;
  try {
    const row = await metaService.get(controller.signal);
    if (!controller.signal.aborted) meta.value = row;
  } catch {
    if (!controller.signal.aborted) metaFailed.value = true;
  }
}
const suggestedPoints = computed(
  () =>
    meta.value?.suggested_meeting_point_options?.[draft.campus] ??
    (meta.value?.suggested_meeting_points?.[draft.campus] ?? []).map((value) => ({
      value,
      label: value,
    })),
);
const suggestedPoint = computed({
  get: () =>
    suggestedPoints.value.some((point) => point.value === draft.meetingPoint)
      ? draft.meetingPoint
      : '',
  set: (value: string) => {
    if (value) draft.meetingPoint = value;
  },
});
onMounted(() => void loadMeta());
// Fixing a meeting starts from the first suggested point of the campus.
watch(
  () => props.state.draft.withMeeting,
  (on) => {
    const first = suggestedPoints.value[0];
    if (on && !props.state.draft.meetingPoint && first)
      props.state.draft.meetingPoint = first.value;
  },
);
watch(locale, () => void loadMeta());
onScopeDispose(() => metaController?.abort());
const {
  draft,
  cancelReason,
  errors,
  actionError,
  actionCode,
  busy,
  blocked,
  deal,
  open,
  attemptsLeft,
  canPropose,
  canAccept,
  canCancel,
  canReschedule,
  canReportNoShow,
  noShowFrom,
  meetingPassed,
  rescheduling,
  ownAccepted,
  startReschedule,
  cancelReschedule,
  run,
} = props.state;
const dialog = ref<'cancel' | 'noShow' | null>(null);
const dialogVisible = computed({
  get: () => dialog.value !== null,
  set: (visible) => {
    if (!visible) dialog.value = null;
  },
});
const language = computed(() => (locale.value === 'en_US' ? 'en-US' : 'es-PE'));
const otherName = computed(() => participantName(props.conversation, props.studentId));
const errorMessage = computed(() =>
  t(
    apiErrorKey(
      actionCode.value,
      'deal.errors.' +
        ({
          400: 'invalid',
          401: 'unauthorized',
          403: 'forbidden',
          404: 'notFound',
          409: 'conflict',
        }[actionError.value ?? 0] ?? 'network'),
    ),
  ),
);
const price = computed(() =>
  new Intl.NumberFormat(language.value, { style: 'currency', currency: 'PEN' }).format(
    deal.value?.price ?? 0,
  ),
);
function when(value: string | number) {
  return new Intl.DateTimeFormat(language.value, { dateStyle: 'long', timeStyle: 'short' }).format(
    new Date(value),
  );
}
const meeting = computed(() => (deal.value?.meetingAt ? when(deal.value.meetingAt) : ''));
const closing = computed(() => (open.value ? null : closingStep(deal.value)));
const title = computed(() => {
  if (rescheduling.value)
    return deal.value?.meetingAt ? 'deal.rescheduleTitle' : 'deal.changeTitle';
  if (deal.value && open.value)
    return deal.value.status === 'agreed' ? 'deal.agreedTitle' : 'deal.reviewTitle';
  if (canPropose.value) return deal.value ? 'deal.anotherTitle' : 'deal.formTitle';
  return deal.value ? 'deal.closedTitles.' + deal.value.status : 'deal.formTitle';
});
async function confirmDialog() {
  if (await run(dialog.value === 'noShow' ? 'noShow' : 'cancel')) dialog.value = null;
}
function openDialog(kind: 'cancel' | 'noShow') {
  errors.value = {};
  dialog.value = kind;
}
watch([canCancel, canReportNoShow], ([cancel, noShow]) => {
  if ((dialog.value === 'cancel' && !cancel) || (dialog.value === 'noShow' && !noShow))
    dialog.value = null;
});
function fieldError(key: keyof typeof errors.value) {
  const message = errors.value[key];
  return message ? t('deal.' + message, { campus: props.conversation.campus }) : '';
}
</script>
<template>
  <section class="deal-card" :aria-label="t('deal.eyebrow')">
    <p
      class="deal-status"
      :class="{ 'deal-status--agreed': ['agreed', 'completed'].includes(deal?.status ?? '') }"
    >
      <i class="pi pi-calendar" aria-hidden="true" />{{
        t('deal.states.' + (deal?.status ?? 'proposed'))
      }}
    </p>
    <h2>{{ t(title) }}</h2>
    <p v-if="actionError !== null && !dialog" class="deal-error" role="alert">{{ errorMessage }}</p>
    <div v-if="deal && !open && !rescheduling" class="deal-outcome-summary">
      <p v-if="closing" role="status">
        {{
          t('deal.events.' + closing.type, {
            name: dealActor(conversation, studentId, closing.actorId, t),
          })
        }}<q v-if="closing.reason" class="deal-reason">{{ closing.reason }}</q>
      </p>
      <p v-if="canPropose" class="deal-muted">
        {{
          deal.status === 'completed'
            ? t('deal.again')
            : t('deal.attemptsLeft', { count: attemptsLeft }, attemptsLeft)
        }}
      </p>
      <p v-else-if="deal.status === 'completed'" class="deal-muted">
        {{ t('deal.completedHint') }}
      </p>
      <p v-else-if="attemptsLeft === 0" class="deal-warning">{{ t('deal.attemptsExhausted') }}</p>
      <p v-else class="deal-warning">{{ t('deal.unavailable') }}</p>
    </div>
    <form
      v-if="canPropose || rescheduling"
      class="deal-form"
      novalidate
      @submit.prevent="run(rescheduling ? 'reschedule' : 'propose')"
    >
      <div class="deal-fields">
        <div>
          <label for="deal-price">{{ t('deal.price') }}</label
          ><InputText
            id="deal-price"
            v-model="draft.price"
            inputmode="decimal"
            :disabled="blocked"
            :aria-invalid="!!errors.price"
            aria-describedby="deal-price-error"
          />
          <p v-if="errors.price" id="deal-price-error" class="deal-error">
            {{ fieldError('price') }}
          </p>
        </div>
        <div>
          <label for="deal-campus">{{ t('deal.campus') }}</label
          ><select
            id="deal-campus"
            v-model="draft.campus"
            :disabled="blocked"
            :aria-invalid="!!errors.campus"
            aria-describedby="deal-campus-error"
          >
            <option v-for="campus in campuses" :key="campus" :value="campus">{{ campus }}</option>
          </select>
          <p
            v-if="errors.campus || draft.campus !== conversation.campus"
            id="deal-campus-error"
            class="deal-warning"
          >
            {{ t('deal.' + (errors.campus ?? 'campusMismatch'), { campus: conversation.campus }) }}
          </p>
        </div>
        <label class="deal-field-wide deal-meeting-toggle">
          <input v-model="draft.withMeeting" type="checkbox" :disabled="blocked" />
          <span>
            <strong>{{ t('deal.withMeeting') }}</strong>
            <small>{{ t(draft.withMeeting ? 'deal.withMeetingOn' : 'deal.withMeetingOff') }}</small>
          </span>
        </label>
        <div v-if="draft.withMeeting" class="deal-field-wide">
          <label for="deal-suggested-point">{{ t('deal.suggestedPoint') }}</label>
          <select id="deal-suggested-point" v-model="suggestedPoint" :disabled="blocked">
            <option value="">{{ t('deal.customPoint') }}</option>
            <option v-for="point in suggestedPoints" :key="point.value" :value="point.value">
              {{ point.label }}
            </option>
          </select>
          <p v-if="metaFailed" class="deal-warning">
            {{ t('deal.suggestionsUnavailable') }}
            <Button text :label="t('market.retry')" @click="loadMeta" />
          </p>
          <label for="deal-point">{{ t('deal.point') }}</label
          ><InputText
            id="deal-point"
            v-model="draft.meetingPoint"
            :maxlength="200"
            :disabled="blocked"
            :aria-invalid="!!errors.meetingPoint"
            aria-describedby="deal-point-error"
          />
          <p v-if="errors.meetingPoint" id="deal-point-error" class="deal-error">
            {{ fieldError('meetingPoint') }}
          </p>
        </div>
        <div v-if="draft.withMeeting">
          <label for="deal-date">{{ t('deal.date') }}</label
          ><InputText
            id="deal-date"
            v-model="draft.date"
            type="date"
            :disabled="blocked"
            :aria-invalid="!!errors.meetingAt"
            aria-describedby="deal-date-error"
          />
        </div>
        <div v-if="draft.withMeeting">
          <label for="deal-time">{{ t('deal.time') }}</label
          ><InputText
            id="deal-time"
            v-model="draft.time"
            type="time"
            :disabled="blocked"
            :aria-invalid="!!errors.meetingAt"
            aria-describedby="deal-date-error"
          />
        </div>
      </div>
      <p v-if="draft.withMeeting && errors.meetingAt" id="deal-date-error" class="deal-error">
        {{ fieldError('meetingAt') }}
      </p>
      <aside class="preview-safety">
        <i class="pi pi-shield" aria-hidden="true" />
        <div>
          <strong>{{ t('deal.safetyTitle') }}</strong>
          <p>{{ t('deal.safety') }}</p>
        </div>
      </aside>
      <footer class="deal-actions">
        <RouterLink
          class="preview-link-button"
          :to="{ name: 'conversation', params: { id: conversation.id } }"
          >{{ t('deal.back') }}</RouterLink
        ><Button
          v-if="rescheduling"
          severity="secondary"
          :label="t('deal.keepSchedule')"
          :disabled="blocked"
          @click="cancelReschedule"
        /><Button
          type="submit"
          icon="pi pi-check"
          :label="t(rescheduling ? 'deal.saveReschedule' : 'deal.send')"
          :disabled="blocked"
          :loading="busy"
        />
      </footer>
    </form>
    <template v-else-if="deal && open">
      <dl class="deal-details">
        <div>
          <dt>{{ t('deal.price') }}</dt>
          <dd>{{ price }}</dd>
        </div>
        <div>
          <dt>{{ t('deal.campus') }}</dt>
          <dd>{{ deal.campus }}</dd>
        </div>
        <div v-if="deal.meetingPoint">
          <dt>{{ t('deal.point') }}</dt>
          <dd>{{ deal.meetingPoint }}</dd>
        </div>
        <div v-if="deal.meetingAt">
          <dt>{{ t('deal.date') }} / {{ t('deal.time') }}</dt>
          <dd>
            <time :datetime="deal.meetingAt">{{ meeting }}</time>
          </dd>
        </div>
      </dl>
      <ul class="deal-acceptances">
        <li>
          <strong>{{ conversation.buyerName }}</strong
          ><span>{{ t(deal.buyerAccepted ? 'deal.accepted' : 'deal.pending') }}</span>
        </li>
        <li>
          <strong>{{ conversation.sellerName }}</strong
          ><span>{{ t(deal.sellerAccepted ? 'deal.accepted' : 'deal.pending') }}</span>
        </li>
      </ul>
      <p v-if="deal.status === 'proposed'">
        {{ t(ownAccepted ? 'deal.waiting' : 'deal.yourTurn') }}
      </p>
      <p v-if="deal.status === 'proposed' && meetingPassed" class="deal-warning">
        {{ t('deal.meetingPassed') }}
      </p>
      <p v-if="deal.holdsReservation" class="deal-reserved" role="status">
        <i class="pi pi-check-circle" aria-hidden="true" />{{ t('deal.reserved') }}
      </p>
      <p v-else-if="conversation.continuous" class="deal-muted">{{ t('deal.continuous') }}</p>
      <p v-if="noShowFrom !== null && !canReportNoShow" class="deal-muted">
        {{ t('deal.noShowFrom', { time: when(noShowFrom) }) }}
      </p>
      <DealSteps :events="deal.events" :conversation="conversation" :student-id="studentId" />
      <p class="deal-muted">{{ t('deal.rules') }}</p>
      <aside class="preview-safety">
        <i class="pi pi-shield" aria-hidden="true" />
        <div>
          <strong>{{ t('deal.safetyTitle') }}</strong>
          <p>{{ t('deal.safety') }}</p>
        </div>
      </aside>
      <footer class="deal-actions">
        <RouterLink
          class="preview-link-button"
          :to="{ name: 'conversation-closeout', params: { id: conversation.id } }"
          >{{ t('closeout.link') }}</RouterLink
        >

        <RouterLink
          class="preview-link-button"
          :to="{ name: 'conversation', params: { id: conversation.id } }"
          >{{ t('deal.back') }}</RouterLink
        ><Button
          v-if="canReschedule"
          severity="secondary"
          :label="t(deal.meetingAt ? 'deal.reschedule' : 'deal.changeTerms')"
          :disabled="blocked"
          @click="startReschedule"
        /><Button
          v-if="canAccept"
          :label="t('deal.accept')"
          icon="pi pi-check"
          :disabled="blocked"
          :loading="busy"
          @click="run('accept')"
        /><Button
          v-if="canReportNoShow"
          :label="t('deal.noShow')"
          severity="secondary"
          :disabled="blocked"
          @click="openDialog('noShow')"
        /><Button
          v-if="canCancel"
          :label="t('deal.cancel')"
          severity="secondary"
          :disabled="blocked"
          @click="openDialog('cancel')"
        />
      </footer>
    </template>
    <template v-else>
      <p v-if="!deal">{{ t('deal.unavailable') }}</p>
      <footer class="deal-actions">
        <RouterLink
          v-if="deal"
          class="preview-link-button"
          :to="{ name: 'conversation-closeout', params: { id: conversation.id } }"
          >{{ t('closeout.link') }}</RouterLink
        ><RouterLink
          class="preview-link-button"
          :to="{ name: 'conversation', params: { id: conversation.id } }"
          >{{ t('deal.back') }}</RouterLink
        >
      </footer>
    </template>
    <Dialog
      v-model:visible="dialogVisible"
      modal
      :header="t(dialog === 'noShow' ? 'deal.noShowTitle' : 'deal.confirmCancel')"
      :closable="!blocked"
      :close-on-escape="!blocked"
      :style="{ width: 'min(480px, calc(100vw - 40px))' }"
    >
      <p v-if="dialog === 'noShow'">{{ t('deal.noShowDescription', { name: otherName }) }}</p>
      <div v-else class="deal-dialog-field">
        <p>{{ t('deal.cancelDescription') }}</p>
        <label for="deal-cancel-reason">{{ t('deal.reason') }}</label>
        <Textarea
          id="deal-cancel-reason"
          v-model="cancelReason"
          rows="3"
          :maxlength="CANCEL_REASON_LIMIT"
          :disabled="blocked"
          :aria-invalid="!!errors.reason"
          aria-describedby="deal-cancel-reason-hint deal-cancel-reason-error"
        />
        <p id="deal-cancel-reason-hint" class="deal-muted">{{ t('deal.reasonHint') }}</p>
        <p v-if="errors.reason" id="deal-cancel-reason-error" class="deal-error">
          {{ t('deal.reasonError') }}
        </p>
      </div>
      <p v-if="actionError !== null" role="alert" class="deal-error">{{ errorMessage }}</p>
      <template #footer
        ><Button
          :label="t('deal.keep')"
          severity="secondary"
          :disabled="blocked"
          @click="dialog = null" /><Button
          :label="t(dialog === 'noShow' ? 'deal.noShow' : 'deal.cancel')"
          :disabled="blocked"
          :loading="busy"
          @click="confirmDialog"
      /></template>
    </Dialog>
  </section>
</template>
