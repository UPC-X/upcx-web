<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import Button from '@/components/ui/Button.vue';
import Dialog from '@/components/ui/Dialog.vue';
import Textarea from '@/components/ui/Textarea.vue';
import AppShell from '@/layouts/AppShell.vue';
import ListingDetailContent from '@/components/catalog/ListingDetailContent.vue';
import ListingConfirmation from '@/components/listings/ListingConfirmation.vue';
import StudentSafetyDialog from '@/components/safety/StudentSafetyDialog.vue';
import { marketplaceService, cachedListing } from '@/services/marketplaceService';
import { currentStudent } from '@/services/authService';
import { listingDetails } from '@/mappers/marketplace';
import { beginEdit, beginRepublish } from '@/features/listings/publicationState';
import { ApiError } from '@/services/apiClient';
import { analyticsService, CONTACT_EXPERIMENT } from '@/services/analyticsService';
import type { Listing, StudentProfile } from '@/types/marketplace';
const props = defineProps<{ own?: boolean }>();
const route = useRoute(),
  router = useRouter();
const { t, locale } = useI18n();
const listing = ref<Listing | null>(cachedListing(String(route.params.id)) ?? null),
  student = ref<StudentProfile | null>(null);
const loading = ref(!listing.value),
  error = ref(''),
  actionError = ref(''),
  sellerError = ref(false),
  busy = ref(false),
  withdrawing = ref(false),
  selling = ref(false),
  showProfile = ref(false),
  safetyOpen = ref(false),
  reporting = ref(false),
  reportReason = ref('misleading'),
  reportDetail = ref(''),
  reportId = ref(''),
  reportError = ref('');
const reportReasons = [
  'prohibited_item',
  'misleading',
  'suspected_fraud',
  'offensive',
  'other',
] as const;
const isOwn = computed(() => listing.value?.sellerId === currentStudent.value?.id);
const isActive = computed(
  () => listing.value?.status === 'available' || listing.value?.status === 'paused',
);
const details = computed(() =>
  listing.value ? listingDetails(listing.value, student.value) : null,
);
const price = computed(() =>
  new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    style: 'currency',
    currency: 'PEN',
  }).format(listing.value?.price ?? 0),
);
async function loadSeller() {
  sellerError.value = false;
  try {
    student.value = await marketplaceService.student(listing.value!.sellerId);
    if (listing.value) listing.value.seller.verified = true;
  } catch {
    sellerError.value = true;
  }
}
async function load() {
  loading.value = !listing.value;
  error.value = '';
  try {
    listing.value = await marketplaceService.listing(String(route.params.id));
    if (props.own && !isOwn.value) {
      await router.replace({ name: 'listing', params: { id: listing.value.id } });
      return;
    }
    if (!props.own && isOwn.value) {
      await router.replace({ name: 'own-listing', params: { id: listing.value.id } });
      return;
    }
    loading.value = false;
    void loadSeller();
    if (!isOwn.value) void startVisit();
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : t('market.loadError');
  } finally {
    loading.value = false;
  }
}
function openSafety() {
  showProfile.value = false;
  safetyOpen.value = true;
}
function blockChanged(blocked: boolean) {
  if (student.value) student.value = { ...student.value, blockedByMe: blocked };
}
async function sendReport() {
  if (!listing.value || busy.value || reportId.value) return;
  busy.value = true;
  reportError.value = '';
  try {
    reportId.value = (
      await marketplaceService.report(listing.value.id, reportReason.value, reportDetail.value)
    ).id;
  } catch (e) {
    reportError.value = e instanceof ApiError ? e.message : t('market.error');
  } finally {
    busy.value = false;
  }
}
async function action(kind: 'save' | 'contact' | 'withdraw') {
  if (!listing.value || busy.value) return;
  busy.value = true;
  actionError.value = '';
  try {
    if (kind === 'save') {
      const wasSaved = listing.value.saved;
      listing.value.saved = !wasSaved;
      try {
        await marketplaceService.setFavorite(listing.value.id, !wasSaved);
        if (!wasSaved) {
          visit.outcome = visit.outcome === 'contact' ? 'contact' : 'favorite';
          analyticsService.track('listing_saved', { visit: visit.id });
        }
      } catch (error) {
        listing.value.saved = wasSaved;
        throw error;
      }
    } else if (kind === 'contact') {
      const target = await marketplaceService.contact(listing.value.id);
      visit.outcome = 'contact';
      await router.push({ name: 'conversation', params: { id: target.id } });
    } else {
      listing.value = await marketplaceService.withdraw(listing.value.id);
      withdrawing.value = false;
    }
  } catch (e) {
    actionError.value = e instanceof ApiError ? e.message : t('market.error');
  } finally {
    busy.value = false;
  }
}
async function changeStatus(status: 'available' | 'paused' | 'sold') {
  if (!listing.value || busy.value) return;
  busy.value = true;
  actionError.value = '';
  try {
    listing.value = await marketplaceService.setStatus(listing.value.id, status);
    selling.value = false;
  } catch (e) {
    actionError.value = e instanceof ApiError ? e.message : t('market.error');
  } finally {
    busy.value = false;
  }
}
async function edit() {
  if (!listing.value) return;
  beginEdit(listing.value);
  await router.push({ name: 'publication' });
}
async function republish() {
  if (!listing.value || !isOwn.value) return;
  beginRepublish(listing.value);
  await router.push({ name: 'publication' });
}
/** EX02 (US53): condition B explains that the conversation continues inside UPC-X; both open the same chat. */
const contactVariant = computed(() => analyticsService.variant(CONTACT_EXPERIMENT));
const visit = { id: '', outcome: 'none' as 'contact' | 'favorite' | 'none', activeMs: 0, since: 0 };
function visible() {
  if (!visit.id) return;
  if (document.visibilityState === 'hidden') {
    if (visit.since) visit.activeMs += performance.now() - visit.since;
    visit.since = 0;
  } else if (!visit.since) visit.since = performance.now();
}
async function startVisit() {
  endVisit();
  await analyticsService.ensureLoaded();
  visit.id = crypto.randomUUID();
  visit.outcome = 'none';
  visit.activeMs = 0;
  visit.since = document.visibilityState === 'hidden' ? 0 : performance.now();
  analyticsService.track('listing_detail_viewed', { visit: visit.id });
  analyticsService.exposed(CONTACT_EXPERIMENT);
}
function endVisit() {
  if (!visit.id) return;
  if (visit.since) visit.activeMs += performance.now() - visit.since;
  analyticsService.track('listing_detail_ended', {
    visit: visit.id,
    outcome: visit.outcome,
    active_seconds: Math.round(visit.activeMs / 1000),
  });
  visit.id = '';
  visit.since = 0;
}
document.addEventListener('visibilitychange', visible);
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', visible);
  endVisit();
});
onMounted(() => void load());
watch(
  () => route.params.id,
  () => {
    listing.value = cachedListing(String(route.params.id)) ?? null;
    student.value = null;
    void load();
  },
);
</script>
<template>
  <AppShell>
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'catalog' }">{{ t('preview.marketplace') }}</RouterLink> /
      {{ own ? t('seller.ownTitle') : t('preview.detail.breadcrumb') }}
    </p>
    <section class="preview-heading">
      <h1 id="page-title" tabindex="-1">
        {{ own ? t('seller.ownTitle') : t('preview.detail.title') }}
      </h1>
    </section>
    <p v-if="loading" role="status">{{ t('market.loading') }}</p>
    <div v-else-if="error" class="preview-empty" role="alert">
      <p>{{ error }}</p>
      <Button :label="t('market.retry')" @click="load" />
    </div>
    <template v-else-if="listing && details">
      <p v-if="actionError" class="seller-field-error" role="alert">{{ actionError }}</p>
      <p v-if="sellerError" role="alert">
        {{ t('market.sellerError') }} <Button :label="t('market.retry')" @click="loadSeller" />
      </p>
      <ListingConfirmation
        v-if="withdrawing"
        :title="t('market.confirmWithdraw')"
        :description="listing.title"
        :cancel-label="t('market.cancel')"
        :confirm-label="t('market.withdraw')"
        :busy="busy"
        @cancel="withdrawing = false"
        @confirm="action('withdraw')"
      />
      <ListingConfirmation
        v-else-if="selling"
        :title="t('market.confirmSold')"
        :description="listing.title"
        :cancel-label="t('market.cancel')"
        :confirm-label="t('market.markSold')"
        :busy="busy"
        @cancel="selling = false"
        @confirm="changeStatus('sold')"
      />
      <ListingDetailContent
        v-else
        production
        :listing="listing"
        :details="details"
        :price="price"
        :review-count="student?.reviewCount"
        :published-label="
          new Intl.DateTimeFormat(locale === 'en_US' ? 'en-US' : 'es-PE').format(listing.createdAt)
        "
        :status-label="t('market.states.' + listing.status)"
        :status-tone="
          listing.status === 'reserved'
            ? 'warning'
            : listing.status === 'available'
              ? undefined
              : 'neutral'
        "
        :profile-enabled="!!student"
        @profile="showProfile = true"
      >
        <template v-if="listing.underReview" #badges>
          <span class="preview-trust-badge listing-status--neutral">{{
            t('market.underReview')
          }}</span>
        </template>
        <template #actions
          ><div class="preview-detail-actions">
            <template v-if="own"
              ><Button
                v-if="['sold', 'withdrawn'].includes(listing.status)"
                :label="t('seller.republish')"
                :disabled="busy"
                @click="republish"
              /><Button
                v-if="isActive"
                :label="t('market.edit')"
                :disabled="busy"
                @click="edit"
              /><Button
                v-if="listing.status === 'available'"
                severity="secondary"
                :label="t('market.pause')"
                :disabled="busy"
                @click="changeStatus('paused')"
              /><Button
                v-if="listing.status === 'paused'"
                severity="secondary"
                :label="t('market.resume')"
                :disabled="busy"
                @click="changeStatus('available')"
              /><Button
                v-if="isActive && !listing.continuous"
                severity="secondary"
                :label="t('market.markSold')"
                :disabled="busy"
                @click="selling = true"
              /><Button
                v-if="isActive"
                severity="secondary"
                :label="t('market.withdraw')"
                :disabled="busy"
                @click="withdrawing = true"
              /><RouterLink
                class="preview-link-button"
                :to="{ name: 'chats', query: { listing_id: listing.id } }"
                >{{ t('market.listingConversations') }}</RouterLink
              ><RouterLink class="preview-link-button" :to="{ name: 'my-listings' }">{{
                t('market.own')
              }}</RouterLink></template
            >
            <template v-else
              ><Button
                :label="t(contactVariant === 'B' ? 'market.contactInApp' : 'market.contact')"
                icon="pi pi-comment"
                :disabled="busy || listing.status !== 'available'"
                :loading="busy"
                @click="action('contact')" /><Button
                severity="secondary"
                :label="t(listing.saved ? 'market.unsave' : 'market.save')"
                :icon="listing.saved ? 'pi pi-heart-fill' : 'pi pi-heart'"
                :disabled="busy"
                :aria-pressed="listing.saved"
                @click="action('save')" /><Button
                v-if="listing.status !== 'withdrawn'"
                severity="secondary"
                :label="t('market.report')"
                :disabled="busy"
                @click="reporting = true"
            /></template>
          </div>
          <p v-if="!isOwn && contactVariant === 'B'" class="contact-in-app-hint">
            {{ t('market.contactInAppHint') }}
          </p>
        </template>
      </ListingDetailContent>
    </template>
    <Dialog v-model:visible="reporting" modal :header="t('market.reportTitle')">
      <form class="support-form" @submit.prevent="sendReport">
        <label for="report-reason">{{ t('market.reportReason') }}</label>
        <select id="report-reason" v-model="reportReason">
          <option v-for="reason in reportReasons" :key="reason" :value="reason">
            {{ t('market.reportReasons.' + reason) }}
          </option>
        </select>
        <label for="report-detail">{{ t('market.reportDetail') }}</label>
        <Textarea id="report-detail" v-model="reportDetail" :rows="4" :maxlength="1000" />
        <p v-if="reportError" role="alert">{{ reportError }}</p>
        <p v-if="reportId" role="status">{{ t('market.reportReceived', { id: reportId }) }}</p>
        <Button
          type="submit"
          :label="t('market.reportSend')"
          :disabled="busy || !!reportId"
          :loading="busy"
        />
      </form>
    </Dialog>
    <StudentSafetyDialog
      v-if="student"
      v-model="safetyOpen"
      :student="{ id: student.id, name: student.name }"
      :blocked="student.blockedByMe"
      @block-change="blockChanged"
    />
    <Dialog v-model:visible="showProfile" modal :header="t('market.sellerProfile')"
      ><template v-if="student"
        ><h2>{{ student.name }}</h2>
        <p v-if="student.blockedByMe" role="status">
          {{ t('safety.blockedNote', { name: student.name }) }}
        </p>
        <p>
          {{
            student.reviewCount
              ? '★ ' + student.rating + ' · ' + t('market.reviews', { count: student.reviewCount })
              : t('market.noReviews')
          }}
        </p>
        <p>{{ t('market.activeListingsCount', { count: student.activeListingsCount ?? 0 }) }}</p>
        <p>{{ t('market.salesCount', { count: student.salesCount }) }}</p>
        <RouterLink :to="{ name: 'catalog', query: { seller_id: student.id } }">{{
          t('market.sellerListings')
        }}</RouterLink>
        <Button
          v-if="!isOwn"
          :label="t('safety.action')"
          icon="pi pi-flag"
          severity="secondary"
          text
          @click="openSafety"
        />
        <article v-for="review in student.reviews" :key="review.id">
          <h3>{{ review.reviewerName }} · {{ review.rating }}/5</h3>
          <p v-if="review.comment">{{ review.comment }}</p>
        </article></template
      ></Dialog
    >
  </AppShell>
</template>
