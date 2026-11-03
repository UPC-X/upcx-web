<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import { useProfilePage } from '@/features/profile/useProfilePage';
import { profileErrorKey } from '@/i18n/profileMessages';
import { safetyService, type BlockedStudent } from '@/services/safetyService';
const { t, locale } = useI18n();
const { rows, loading, more, error, load, retry } = useProfilePage((limit, offset, signal) =>
  safetyService.blocks(limit, offset, signal),
);
const removing = ref(''),
  failed = ref(false);
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'medium',
  }).format(new Date(value));
}
async function unblock(row: BlockedStudent) {
  if (removing.value) return;
  removing.value = row.id;
  failed.value = false;
  try {
    await safetyService.unblock(row.id);
    await load();
  } catch {
    failed.value = true;
  } finally {
    removing.value = '';
  }
}
onMounted(() => void load());
</script>
<template>
  <section class="profile-card" :aria-busy="loading">
    <h2>{{ t('profile.blocks') }}</h2>
    <p class="profile-muted">{{ t('safety.blocksHelp') }}</p>
    <div v-if="error !== null" role="alert">
      <p>{{ t(profileErrorKey(error)) }}</p>
      <Button
        v-if="![401, 403, 404].includes(error)"
        :label="t('profile.retry')"
        :disabled="loading"
        @click="retry"
      />
    </div>
    <p v-if="failed" role="alert">{{ t('safety.error') }}</p>
    <p v-if="loading" role="status">{{ t('profile.loading') }}</p>
    <p v-if="!loading && error === null && !rows.length">{{ t('safety.blocksEmpty') }}</p>
    <ul class="safety-blocks">
      <li v-for="row in rows" :key="row.id">
        <div>
          <strong>{{ row.name }}</strong>
          <time :datetime="row.blockedAt">{{
            t('safety.blockedOn', { date: date(row.blockedAt) })
          }}</time>
        </div>
        <Button
          :label="t('safety.unblockShort')"
          :aria-label="t('safety.unblock', { name: row.name })"
          severity="secondary"
          :disabled="!!removing"
          :loading="removing === row.id"
          @click="unblock(row)"
        />
      </li>
    </ul>
    <footer v-if="more" class="profile-section-actions">
      <Button
        :label="t('profile.more')"
        severity="secondary"
        :disabled="loading || error !== null"
        @click="load(true)"
      />
    </footer>
  </section>
</template>
