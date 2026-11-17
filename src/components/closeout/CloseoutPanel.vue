<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import Textarea from '@/components/ui/Textarea.vue';
import Dialog from '@/components/ui/Dialog.vue';
import type { Conversation } from '@/types/chat';
import type { useCloseout } from '@/features/closeout/useCloseout';
import { REVIEW_COMMENT_LIMIT } from '@/features/closeout/validation';
import { closingStep } from '@/features/deals/dealSteps';
import { closeoutErrorKey } from '@/i18n/closeoutMessages';
import { apiErrorKey } from '@/i18n/apiErrorMessages';
import { participantName } from '@/types/chat';
import StudentReputation from './StudentReputation.vue';
const props = defineProps<{
  state: ReturnType<typeof useCloseout>;
  conversation: Conversation;
  studentId: string;
}>();
const { t, locale } = useI18n();
const {
  draft,
  errors,
  actionError,
  actionCode,
  busy,
  blocked,
  deal,
  previous,
  ownConfirmed,
  ownReview,
  canConfirm,
  canReview,
  reviewSuccess,
  run,
} = props.state;
const confirm = ref(false);
const otherName = computed(() => participantName(props.conversation, props.studentId));
const otherId = computed(() =>
  props.studentId === props.conversation.buyerId
    ? props.conversation.sellerId
    : props.conversation.buyerId,
);
const errorMessage = computed(() =>
  t(apiErrorKey(actionCode.value, closeoutErrorKey(actionError.value))),
);
const revision = computed(() =>
  (deal.value?.reviews ?? [])
    .map((row) => row.id)
    .sort()
    .join(','),
);
function name(id: string) {
  return id === props.conversation.buyerId
    ? props.conversation.buyerName
    : id === props.conversation.sellerId
      ? props.conversation.sellerName
      : t('closeout.unknown', { id });
}
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(value));
}
async function deliver() {
  if (await run('confirm')) confirm.value = false;
}
watch(canConfirm, (value) => {
  if (!value) confirm.value = false;
});
</script>
<template>
  <section class="deal-card closeout-panel" :aria-label="t('closeout.eyebrow')">
    <p v-if="!deal" class="deal-warning">{{ t('closeout.noDeal') }}</p>
    <template v-else>
      <p v-if="previous" class="closeout-previous">
        {{
          deal.meetingAt
            ? t('closeout.previous', { date: date(deal.meetingAt) })
            : t('closeout.previousUndated')
        }}
        <RouterLink :to="{ name: 'conversation-closeout', params: { id: conversation.id } }">{{
          t('closeout.current')
        }}</RouterLink>
      </p>
      <p
        class="deal-status"
        :class="{ 'deal-status--agreed': ['agreed', 'completed'].includes(deal.status) }"
      >
        <i
          :class="['pi', deal.status === 'completed' ? 'pi-check-circle' : 'pi-clock']"
          aria-hidden="true"
        />{{ t(deal.status === 'completed' ? 'closeout.both' : 'deal.states.' + deal.status) }}
      </p>
      <p v-if="actionError !== null" role="alert" class="deal-error">{{ errorMessage }}</p>
      <p v-if="deal.status === 'proposed'" class="deal-warning">{{ t('closeout.proposed') }}</p>
      <p v-else-if="deal.status === 'cancelled'" class="deal-muted">
        {{ t(closingStep(deal)?.type === 'expired' ? 'closeout.expired' : 'closeout.cancelled') }}
      </p>
      <p v-else-if="deal.status === 'no_show'" class="deal-muted">{{ t('closeout.noShow') }}</p>
      <template v-else>
        <h2 v-if="deal.status === 'agreed'">{{ t('closeout.confirmTitle') }}</h2>
        <ul v-if="deal.status === 'agreed'" class="closeout-confirmations">
          <li
            v-for="participant in [
              { id: conversation.buyerId, confirmed: deal.buyerConfirmed },
              { id: conversation.sellerId, confirmed: deal.sellerConfirmed },
            ]"
            :key="participant.id"
          >
            <i
              :class="['pi', participant.confirmed ? 'pi-check-circle' : 'pi-clock']"
              aria-hidden="true"
            />
            <div>
              <strong>{{ name(participant.id) }}</strong>
              <p>{{ t(participant.confirmed ? 'closeout.confirmed' : 'closeout.pending') }}</p>
            </div>
          </li>
        </ul>
        <aside v-if="deal.status === 'agreed'" class="closeout-info">
          <i class="pi pi-info-circle" aria-hidden="true" />
          <div>
            <strong>{{ t('closeout.needed') }}</strong>
            <p>{{ t('closeout.optional') }}</p>
          </div>
        </aside>
        <Button
          v-if="canConfirm"
          class="closeout-primary"
          icon="pi pi-check"
          :label="t('closeout.confirm')"
          :disabled="blocked"
          :loading="busy"
          @click="confirm = true"
        />
        <p
          v-else-if="deal.status === 'agreed' && ownConfirmed"
          role="status"
          class="closeout-waiting"
        >
          {{ t('closeout.waiting', { name: otherName }) }}
        </p>
        <template v-if="deal.status === 'completed'">
          <div v-if="reviewSuccess" class="closeout-success" role="status">
            <i class="pi pi-star" aria-hidden="true" />
            <h2>{{ t('closeout.reviewSuccess') }}</h2>
            <p>{{ t('closeout.reviewHelp') }}</p>
          </div>
          <p v-else-if="ownReview" role="status" class="closeout-waiting">
            {{ t('closeout.reviewed') }}
          </p>
          <form
            v-if="canReview"
            class="closeout-review-form"
            novalidate
            @submit.prevent="run('review')"
          >
            <h2>{{ t('closeout.rate', { name: otherName }) }}</h2>
            <fieldset
              class="closeout-stars"
              :disabled="blocked"
              :aria-invalid="!!errors.rating"
              aria-describedby="closeout-rating-error"
            >
              <legend>{{ t('closeout.rating') }}</legend>
              <label
                v-for="count in 5"
                :key="count"
                :class="{ 'closeout-star-selected': draft.rating && count <= draft.rating }"
                ><input
                  v-model="draft.rating"
                  type="radio"
                  name="closeout-rating"
                  :value="count"
                  :aria-label="t('closeout.stars', { count })" /><i
                  :class="[
                    'pi',
                    draft.rating && count <= draft.rating ? 'pi-star-fill' : 'pi-star',
                  ]"
                  aria-hidden="true"
              /></label>
            </fieldset>
            <p v-if="errors.rating" id="closeout-rating-error" class="deal-error">
              {{ t('closeout.' + errors.rating) }}
            </p>
            <label for="closeout-comment">{{ t('closeout.comment') }}</label
            ><Textarea
              id="closeout-comment"
              v-model="draft.comment"
              rows="5"
              :maxlength="REVIEW_COMMENT_LIMIT"
              :disabled="blocked"
              :aria-invalid="!!errors.comment"
              aria-describedby="closeout-comment-limit closeout-comment-error"
            />
            <p id="closeout-comment-limit" class="deal-muted">{{ t('closeout.limit') }}</p>
            <p v-if="errors.comment" id="closeout-comment-error" class="deal-error">
              {{ t('closeout.' + errors.comment) }}
            </p>
            <aside class="preview-safety">
              <i class="pi pi-shield" aria-hidden="true" />
              <div>
                <strong>{{ t('closeout.oneReview') }}</strong>
                <p>{{ t('closeout.reviewHelp') }}</p>
              </div>
            </aside>
            <Button
              type="submit"
              class="closeout-primary"
              :label="t('closeout.sendReview')"
              icon="pi pi-star"
              :disabled="blocked"
              :loading="busy"
            />
          </form>
          <h2>{{ t('closeout.reviews') }}</h2>
          <p v-if="!deal.reviews.length" class="deal-muted">{{ t('closeout.empty') }}</p>
          <article v-for="review in deal.reviews" :key="review.id" class="closeout-review">
            <strong>{{ t('closeout.reviewBy', { name: name(review.reviewerId) }) }}</strong>
            <p :aria-label="t('closeout.stars', { count: review.rating })">
              <span aria-hidden="true"
                >{{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5 - review.rating) }}</span
              >
            </p>
            <p v-if="review.comment" class="closeout-comment">{{ review.comment }}</p>
            <time :datetime="review.createdAt">{{ date(review.createdAt) }}</time>
          </article>
          <StudentReputation :id="otherId" :revision="revision" />
        </template>
      </template>
    </template>
    <footer class="deal-actions">
      <RouterLink
        class="preview-link-button"
        :to="{ name: 'conversation', params: { id: conversation.id } }"
        >{{ t('deal.back') }}</RouterLink
      ><RouterLink
        v-if="deal && ['proposed', 'agreed'].includes(deal.status)"
        class="preview-link-button"
        :to="{ name: 'conversation-deal', params: { id: conversation.id } }"
        >{{ t('deal.view') }}</RouterLink
      >
    </footer>
    <Dialog
      v-model:visible="confirm"
      modal
      :header="t('closeout.dialogTitle')"
      :closable="!busy"
      :close-on-escape="!busy"
      :style="{ width: 'min(480px, calc(100vw - 40px))' }"
      ><p>{{ t('closeout.dialogText') }}</p>
      <p v-if="actionError !== null" role="alert" class="deal-error">{{ errorMessage }}</p>
      <template #footer
        ><Button
          :label="t('closeout.keep')"
          severity="secondary"
          :disabled="busy"
          @click="confirm = false" /><Button
          :label="t('closeout.confirm')"
          :disabled="blocked || !canConfirm"
          :loading="busy"
          @click="deliver" /></template
    ></Dialog>
  </section>
</template>
