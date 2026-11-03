<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import { marketplaceService } from '@/services/marketplaceService';
import { useProfilePage } from '@/features/profile/useProfilePage';
import { profileErrorKey } from '@/i18n/profileMessages';
const { t, locale } = useI18n();
const role = ref<'buying' | 'selling'>('buying');
const { rows, loading, more, error, load, retry } = useProfilePage((limit, offset, signal) =>
  marketplaceService.history(role.value, { limit, offset }, signal),
);
watch(role, () => void load());
function money(value: number) {
  return new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    style: 'currency',
    currency: 'PEN',
  }).format(value);
}
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
onMounted(() => void load());
</script>
<template>
  <section class="profile-card" :aria-busy="loading">
    <header class="profile-section-header">
      <h2>{{ t('profile.history') }}</h2>
      <div class="profile-status-filters" role="group" :aria-label="t('profile.history')">
        <button type="button" :aria-pressed="role === 'buying'" @click="role = 'buying'">
          {{ t('profile.buying') }}
        </button>
        <button type="button" :aria-pressed="role === 'selling'" @click="role = 'selling'">
          {{ t('profile.selling') }}
        </button>
      </div>
    </header>
    <p>{{ t('profile.historyHelp') }}</p>
    <div v-if="error !== null" role="alert">
      <p>{{ t(profileErrorKey(error)) }}</p>
      <Button
        v-if="![401, 403, 404].includes(error)"
        :label="t('profile.retry')"
        :disabled="loading"
        @click="retry"
      />
    </div>
    <p v-if="loading" role="status">{{ t('profile.loading') }}</p>
    <p v-if="!loading && error === null && !rows.length">
      {{ t(role === 'buying' ? 'profile.emptyBuying' : 'profile.emptySelling') }}
    </p>
    <ul class="profile-conversations">
      <li v-for="row in rows" :key="row.id">
        <RouterLink
          :to="{
            name: 'conversation-closeout',
            params: { id: row.conversationId },
            query: { acuerdo: row.id },
          }"
          ><strong>{{ row.title }}</strong
          ><span>{{ t('profile.counterpart', { name: row.counterpartName }) }}</span
          ><span>{{ money(row.price) }}</span
          ><time :datetime="row.meetingAt">{{
            t('profile.meeting', { date: date(row.meetingAt) })
          }}</time
          ><span v-if="row.reviewed">{{ t('profile.reviewed') }}</span
          ><i class="pi pi-arrow-right" aria-hidden="true"
        /></RouterLink>
      </li>
    </ul>
    <footer class="profile-section-actions">
      <Button
        v-if="more"
        :label="t('profile.more')"
        severity="secondary"
        :disabled="loading || error !== null"
        @click="load(true)"
      /><Button :label="t('profile.refresh')" text :disabled="loading" @click="load()" />
    </footer>
  </section>
</template>
