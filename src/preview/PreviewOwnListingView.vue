<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import PreviewLayout from './PreviewLayout.vue';
import ListingDetailContent from '@/components/catalog/ListingDetailContent.vue';
import ListingReferenceCard from '@/components/catalog/ListingReferenceCard.vue';
import OwnListingActions from '@/components/listings/OwnListingActions.vue';
import ListingConfirmation from '@/components/listings/ListingConfirmation.vue';
import SellerResult from '@/components/listings/SellerResult.vue';
import { sellerSession, sellerPersona } from '@/mocks/sellerSession';
import type { OwnListingStatus } from '@/features/listings/types';
import { useSellerPresentation } from './useSellerPresentation';
import { installPreviewMessages } from './messages';
import { installSellerMessages } from './sellerMessages';
import './seller.css';
installPreviewMessages();
installSellerMessages();
const { t, locale } = useI18n();
const router = useRouter();
const { published, conversations } = sellerSession;
const data = computed(() => published.value.data);
const { listing, details, price, conditionLabel, availabilityLabel } = useSellerPresentation(data);
const displayListing = computed(() => ({
  ...listing.value,
  status: published.value.status === 'reserved' ? ('reserved' as const) : undefined,
}));
type Stage =
  | 'detail'
  | 'reserve'
  | 'withdrawConfirm'
  | 'sellConfirm'
  | 'reservedSuccess'
  | 'reactivatedSuccess';
const stage = ref<Stage>('detail');
const selected = ref('');
const reserveError = ref(false);
const actionError = ref(false);
const result = computed(() =>
  stage.value === 'reservedSuccess'
    ? 'reserved'
    : stage.value === 'reactivatedSuccess'
      ? 'reactivated'
      : ['paused', 'withdrawn'].includes(published.value.status)
        ? published.value.status
        : null,
);
watch(
  [stage, () => published.value.status, locale],
  () => {
    document.title = t('seller.ownDocument');
    void nextTick(() => document.getElementById('preview-title')?.focus({ preventScroll: true }));
  },
  { immediate: true },
);
function change(next: OwnListingStatus, nextStage: Stage = 'detail', conversation?: string) {
  try {
    sellerSession.transition(next, conversation);
    stage.value = nextStage;
    actionError.value = false;
  } catch {
    actionError.value = true;
  }
}
function edit() {
  try {
    sellerSession.beginEdit();
    void router.push({ name: 'preview-publication' });
  } catch {
    actionError.value = true;
  }
}
function cancel() {
  stage.value = 'detail';
}
function reserve() {
  reserveError.value = !selected.value;
  if (reserveError.value) {
    void nextTick(() => document.getElementById('seller-conversation')?.focus());
    return;
  }
  change('reserved', 'reservedSuccess', selected.value);
}
function escape(event: KeyboardEvent) {
  if (event.key === 'Escape' && ['reserve', 'withdrawConfirm', 'sellConfirm'].includes(stage.value))
    cancel();
}
onMounted(() => document.addEventListener('keydown', escape));
onBeforeUnmount(() => document.removeEventListener('keydown', escape));
</script>
<template>
  <PreviewLayout :persona="sellerPersona">
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'preview-catalog' }">{{ t('preview.marketplace') }}</RouterLink
      ><span aria-hidden="true">/</span>{{ t('seller.ownTitle') }}
    </p>
    <p v-if="actionError" class="seller-field-error" role="alert">{{ t('seller.actionError') }}</p>
    <ListingConfirmation
      v-if="stage === 'withdrawConfirm' || stage === 'sellConfirm'"
      :title="t(stage === 'withdrawConfirm' ? 'seller.withdrawTitle' : 'seller.sellTitle')"
      :description="
        t(stage === 'withdrawConfirm' ? 'seller.withdrawDescription' : 'seller.sellDescription', {
          title: data.title,
        })
      "
      :cancel-label="t(stage === 'withdrawConfirm' ? 'seller.keepPublished' : 'seller.return')"
      :confirm-label="
        t(stage === 'withdrawConfirm' ? 'seller.withdrawConfirm' : 'seller.sellConfirm')
      "
      @cancel="cancel"
      @confirm="change(stage === 'withdrawConfirm' ? 'withdrawn' : 'sold')"
    />
    <template v-else-if="stage === 'reserve'">
      <section class="preview-heading">
        <p class="preview-eyebrow">{{ t('seller.reserveEyebrow') }}</p>
        <h1 id="preview-title" tabindex="-1">{{ t('seller.reserveTitle') }}</h1>
        <p>{{ t('seller.reserveIntro') }}</p>
      </section>
      <div class="seller-form-grid">
        <form class="seller-panel" @submit.prevent="reserve">
          <fieldset class="seller-reservation">
            <legend>{{ t('seller.reserveQuestion') }}</legend>
            <label
              v-for="conversation in conversations"
              :key="conversation.id"
              class="seller-conversation"
              ><input
                id="seller-conversation"
                v-model="selected"
                type="radio"
                :value="conversation.id"
                name="seller-conversation"
                :aria-invalid="reserveError"
                :aria-describedby="reserveError ? 'seller-reserve-error' : undefined"
              /><span class="preview-seller-avatar" aria-hidden="true">{{
                conversation.initials
              }}</span
              ><span
                ><strong>{{ conversation.name }}</strong
                ><small>{{ t('seller.conversation', { title: data.title }) }}</small></span
              ></label
            >
          </fieldset>
          <p v-if="reserveError" id="seller-reserve-error" class="seller-field-error" role="alert">
            {{ t('seller.reserveRequired') }}
          </p>
          <aside class="preview-safety seller-reserve-hint">
            <i class="pi pi-info-circle" aria-hidden="true" />
            <div>
              <strong>{{ t('seller.reserveHintTitle') }}</strong>
              <p>{{ t('seller.reserveHint') }}</p>
            </div>
          </aside>
          <div class="seller-form-actions">
            <Button
              type="button"
              severity="secondary"
              :label="t('seller.cancel')"
              @click="cancel"
            /><Button type="submit" :label="t('seller.reserveConfirm')" />
          </div>
        </form>
        <ListingReferenceCard
          :listing="listing"
          :price="price"
          :person-label="t('seller.buyer')"
          person-name="Sebastián Torres"
        />
      </div>
    </template>
    <SellerResult
      v-else-if="result"
      :title="t('seller.' + result + 'Title')"
      :description="t('seller.' + result + 'Description', { title: data.title })"
    >
      <template v-if="result === 'paused'"
        ><Button
          :label="t('seller.reactivate')"
          @click="change('available', 'reactivatedSuccess')" /><Button
          severity="secondary"
          :label="t('seller.withdraw')"
          @click="stage = 'withdrawConfirm'"
      /></template>
      <template v-else-if="result === 'withdrawn'"
        ><Button :label="t('seller.myListings')" disabled />
        <p class="seller-pending">{{ t('seller.personalPending') }}</p></template
      >
      <template v-else
        ><Button
          v-if="result === 'reserved'"
          :label="t('seller.returnConversation')"
          disabled
        /><Button severity="secondary" :label="t('seller.viewOwn')" @click="stage = 'detail'" />
        <p v-if="result === 'reserved'" class="seller-pending">
          {{ t('seller.conversationPending') }}
        </p></template
      >
      <span
        class="preview-trust-badge"
        :class="{ 'listing-status--neutral': result !== 'reactivated' }"
        >{{ t('seller.status.' + published.status) }}</span
      >
    </SellerResult>
    <template v-else>
      <section class="preview-heading">
        <h1 id="preview-title" tabindex="-1">{{ t('seller.ownTitle') }}</h1>
        <p>{{ t('seller.ownIntro') }}</p>
      </section>
      <ListingDetailContent
        :listing="displayListing"
        :details="details"
        :price="price"
        :condition-label="conditionLabel"
        :availability-label="availabilityLabel"
        :status-label="t('seller.status.' + published.status)"
        :profile-enabled="false"
        :status-tone="
          published.status === 'reserved'
            ? 'warning'
            : published.status === 'sold'
              ? 'neutral'
              : undefined
        "
        :status-icon="published.status === 'reserved' ? 'pi-clock' : 'pi-check'"
      >
        <template #badges
          ><span v-if="data.availability === 'continuous'" class="preview-trust-badge">{{
            t('seller.availability.continuous')
          }}</span></template
        >
        <template #actions
          ><OwnListingActions
            v-if="published.status !== 'sold'"
            :status="published.status"
            :availability="data.availability"
            @edit="edit"
            @reserve="stage = 'reserve'"
            @sell="stage = 'sellConfirm'"
            @pause="change('paused')"
            @withdraw="stage = 'withdrawConfirm'"
        /></template>
      </ListingDetailContent>
    </template>
  </PreviewLayout>
</template>
