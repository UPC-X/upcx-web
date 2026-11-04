<script setup lang="ts">
import { onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import { chatService } from '@/services/chatService';
import { currentStudent } from '@/services/authService';
import { participantName } from '@/types/chat';
import { useProfilePage } from '@/features/profile/useProfilePage';
import { profileErrorKey } from '@/i18n/profileMessages';
const { t, locale } = useI18n();
const { rows, loading, more, error, load, retry } = useProfilePage((limit, offset, signal) =>
  chatService.conversationsPage(limit, offset, signal),
);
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
      <h2>{{ t('profile.conversations') }}</h2>
      <RouterLink class="preview-link-button" :to="{ name: 'chats' }">{{
        t('preview.chats')
      }}</RouterLink>
    </header>
    <p>{{ t('profile.conversationsHelp') }}</p>
    <p class="profile-muted">{{ t('profile.conversationContext') }}</p>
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
    <p v-if="!loading && error === null && !rows.length">{{ t('profile.emptyConversations') }}</p>
    <ul class="profile-conversations">
      <li v-for="row in rows" :key="row.id">
        <RouterLink :to="{ name: 'conversation', params: { id: row.id } }"
          ><strong>{{ row.title }}</strong
          ><span>{{ participantName(row, currentStudent?.id ?? '') }}</span
          ><time :datetime="row.lastActivityAt">{{
            t('profile.activityAt', { date: date(row.lastActivityAt) })
          }}</time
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
