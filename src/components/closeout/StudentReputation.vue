<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import { useStudentReputation } from '@/features/closeout/useStudentReputation';
import { closeoutErrorKey } from '@/i18n/closeoutMessages';
const props = withDefaults(
  defineProps<{ id: string; revision?: string; showBreakdown?: boolean }>(),
  { revision: '', showBreakdown: false },
);
const { t, locale } = useI18n();
const { profile, loading, error, more, load } = useStudentReputation(
  computed(() => props.id),
  computed(() => props.revision),
);
const positiveShare = computed(() => {
  const row = profile.value;
  return row?.reviewCount
    ? Math.round(
        (((row.ratingBreakdown[4] ?? 0) + (row.ratingBreakdown[5] ?? 0)) / row.reviewCount) * 100,
      )
    : null;
});
// Share of the received reviews that gave each star count, for the distribution bars.
function share(stars: number) {
  const total = profile.value?.reviewCount ?? 0;
  return total ? ((profile.value?.ratingBreakdown[stars] ?? 0) / total) * 100 : 0;
}
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'long',
  }).format(new Date(value));
}
</script>
<template>
  <section
    class="closeout-reputation"
    :aria-label="profile ? t('closeout.reputation', { name: profile.name }) : t('closeout.loading')"
  >
    <p v-if="loading && !profile" role="status">{{ t('closeout.loading') }}</p>
    <div v-if="error !== null" role="alert">
      <p>{{ t(closeoutErrorKey(error)) }}</p>
      <Button
        v-if="![401, 403, 404].includes(error)"
        :label="t('closeout.retry')"
        severity="secondary"
        @click="load()"
      />
    </div>
    <template v-if="profile"
      ><h2>{{ t('closeout.reputation', { name: profile.name }) }}</h2>
      <p class="closeout-rating-summary">
        {{
          profile.reviewCount
            ? t(
                'closeout.reputationSummary',
                {
                  rating: new Intl.NumberFormat(locale === 'en_US' ? 'en-US' : 'es-PE', {
                    maximumFractionDigits: 2,
                  }).format(profile.rating),
                  count: profile.reviewCount,
                },
                profile.reviewCount,
              )
            : t('closeout.noReputation')
        }}
      </p>
      <template v-if="showBreakdown">
        <p v-if="profile.completedDealsCount !== undefined" class="closeout-sales">
          {{ t('closeout.completedDeals', { count: profile.completedDealsCount }) }}
        </p>
        <p class="closeout-sales">
          {{
            positiveShare === null
              ? t('closeout.noPositiveReviews')
              : t('closeout.positiveReviews', { percent: positiveShare })
          }}
        </p>
        <p class="closeout-sales">{{ t('closeout.salesCount', { count: profile.salesCount }) }}</p>
        <p class="closeout-sales">
          {{ t('market.activeListingsCount', { count: profile.activeListingsCount ?? 0 }) }}
        </p>
        <p v-if="profile.noShowDeclarations" class="closeout-sales">
          {{ t('closeout.noShows', { count: profile.noShowDeclarations }) }}
        </p>
        <section v-if="profile.reviewCount" class="closeout-breakdown">
          <h3>{{ t('closeout.breakdown') }}</h3>
          <ul>
            <li v-for="stars in [5, 4, 3, 2, 1]" :key="stars">
              <span>{{ '★ ' + stars }}</span>
              <span class="closeout-breakdown-bar" aria-hidden="true"
                ><span :style="{ '--share': share(stars) + '%' }"
              /></span>
              <span>{{ profile.ratingBreakdown[stars] ?? 0 }}</span>
            </li>
          </ul>
        </section>
      </template>
      <article v-for="review in profile.reviews" :key="review.id" class="closeout-review">
        <strong>{{ t('closeout.reviewBy', { name: review.reviewerName }) }}</strong>
        <p :aria-label="t('closeout.stars', { count: review.rating })">
          <span aria-hidden="true"
            >{{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5 - review.rating) }}</span
          >
        </p>
        <p v-if="review.comment" class="closeout-comment">{{ review.comment }}</p>
        <time :datetime="review.createdAt">{{ date(review.createdAt) }}</time>
      </article>
      <Button
        v-if="more"
        :label="t('closeout.more')"
        severity="secondary"
        :disabled="loading"
        :loading="loading"
        @click="load(true)"
      />
    </template>
  </section>
</template>
