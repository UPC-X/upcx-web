<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from 'primevue/button';
import { useStudentReputation } from '@/features/closeout/useStudentReputation';
import { closeoutErrorKey } from '@/i18n/closeoutMessages';
const props = withDefaults(defineProps<{ id: string; revision?: string }>(), { revision: '' });
const { t, locale } = useI18n();
const { profile, loading, error, more, load } = useStudentReputation(
  computed(() => props.id),
  computed(() => props.revision),
);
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
      <article v-for="review in profile.reviews" :key="review.id" class="closeout-review">
        <strong>{{ t('closeout.reviewBy', { name: review.reviewerName }) }}</strong>
        <p :aria-label="t('closeout.stars', { count: review.rating })">
          <span aria-hidden="true"
            >{{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5 - review.rating) }}</span
          >
        </p>
        <p class="closeout-comment">{{ review.comment }}</p>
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
