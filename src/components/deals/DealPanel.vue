<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Dialog from 'primevue/dialog';
import { campuses } from '@/features/catalog/types';
import type { useDeal } from '@/features/deals/useDeal';
import type { Conversation } from '@/types/chat';
const props = defineProps<{ state: ReturnType<typeof useDeal>; conversation: Conversation }>();
const { t, locale } = useI18n();
const {
  draft,
  errors,
  actionError,
  busy,
  blocked,
  deal,
  canPropose,
  canAccept,
  canCancel,
  canReschedule,
  rescheduling,
  ownAccepted,
  startReschedule,
  cancelReschedule,
  run,
} = props.state;
const confirm = ref(false);
const language = computed(() => (locale.value === 'en_US' ? 'en-US' : 'es-PE'));
const errorMessage = computed(() =>
  t(
    'deal.errors.' +
      ({ 400: 'invalid', 401: 'unauthorized', 403: 'forbidden', 404: 'notFound', 409: 'conflict' }[
        actionError.value ?? 0
      ] ?? 'network'),
  ),
);
const price = computed(() =>
  new Intl.NumberFormat(language.value, { style: 'currency', currency: 'PEN' }).format(
    deal.value?.price ?? 0,
  ),
);
const meeting = computed(() =>
  deal.value
    ? new Intl.DateTimeFormat(language.value, { dateStyle: 'long', timeStyle: 'short' }).format(
        new Date(deal.value.meetingAt),
      )
    : '',
);
async function cancel() {
  if (await run('cancel')) confirm.value = false;
}
watch(canCancel, (value) => {
  if (!value) confirm.value = false;
});
function fieldError(key: keyof typeof errors.value) {
  const message = errors.value[key];
  return message ? t('deal.' + message, { campus: props.conversation.campus }) : '';
}
</script>
<template>
  <section class="deal-card" :aria-label="t('deal.eyebrow')">
    <p class="deal-status" :class="{ 'deal-status--agreed': deal?.status === 'agreed' }">
      <i class="pi pi-calendar" aria-hidden="true" />{{
        t('deal.states.' + (deal?.status ?? 'proposed'))
      }}
    </p>
    <h2>
      {{
        rescheduling
          ? t('deal.rescheduleTitle')
          : deal
            ? deal.status === 'agreed'
              ? t('deal.agreedTitle')
              : t('deal.reviewTitle')
            : t('deal.formTitle')
      }}
    </h2>
    <p v-if="actionError !== null" class="deal-error" role="alert">{{ errorMessage }}</p>
    <form
      v-if="(!deal && canPropose) || rescheduling"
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
        <div class="deal-field-wide">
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
        <div>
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
        <div>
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
      <p v-if="errors.meetingAt" id="deal-date-error" class="deal-error">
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
    <template v-else-if="deal">
      <RouterLink
        class="preview-link-button"
        :to="{ name: 'conversation-evidences', params: { id: conversation.id } }"
        >{{ t('evidence.link') }}</RouterLink
      >
      <dl class="deal-details">
        <div>
          <dt>{{ t('deal.price') }}</dt>
          <dd>{{ price }}</dd>
        </div>
        <div>
          <dt>{{ t('deal.campus') }}</dt>
          <dd>{{ deal.campus }}</dd>
        </div>
        <div>
          <dt>{{ t('deal.point') }}</dt>
          <dd>{{ deal.meetingPoint }}</dd>
        </div>
        <div>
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
      <p v-if="conversation.listingStatus === 'reserved'" class="deal-reserved" role="status">
        <i class="pi pi-check-circle" aria-hidden="true" />{{ t('deal.reserved') }}
      </p>
      <p class="deal-muted">{{ t('deal.oneDeal') }}</p>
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
          :label="t('deal.reschedule')"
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
          v-if="canCancel"
          :label="t('deal.cancel')"
          severity="secondary"
          :disabled="blocked"
          @click="confirm = true"
        />
      </footer>
    </template>
    <div v-else>
      <p>{{ t('deal.unavailable') }}</p>
      <RouterLink :to="{ name: 'conversation', params: { id: conversation.id } }">{{
        t('deal.back')
      }}</RouterLink>
    </div>
    <Dialog
      v-model:visible="confirm"
      modal
      :header="t('deal.confirmCancel')"
      :closable="!blocked"
      :close-on-escape="!blocked"
      :style="{ width: 'min(480px, calc(100vw - 40px))' }"
      ><p>{{ t('deal.cancelDescription') }}</p>
      <p v-if="actionError !== null" role="alert" class="deal-error">{{ errorMessage }}</p>
      <template #footer
        ><Button
          :label="t('deal.keep')"
          severity="secondary"
          :disabled="blocked"
          @click="confirm = false" /><Button
          :label="t('deal.cancel')"
          :disabled="blocked"
          :loading="busy"
          @click="cancel" /></template
    ></Dialog>
  </section>
</template>
