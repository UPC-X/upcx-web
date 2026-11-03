<script setup lang="ts">
import { onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import AppShell from '@/layouts/AppShell.vue';
import { installNotificationMessages } from '@/i18n/notificationMessages';
import { useNotifications } from '@/features/notifications/useNotifications';
import { notificationTarget } from '@/types/notification';
import { unreadNotifications } from '@/features/chats/unreadStore';
import '@/assets/styles/notifications.css';
installNotificationMessages();
const { t, locale } = useI18n();
const { rows, unreadOnly, loading, error, actionError, marking, more, total, load, markRead } =
  useNotifications();
function date(value: string) {
  return new Intl.DateTimeFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}
onMounted(() => void load());
</script>
<template>
  <AppShell>
    <section class="notification-page" :aria-busy="loading">
      <header class="preview-heading">
        <div>
          <h1 id="page-title" tabindex="-1">{{ t('notifications.title') }}</h1>
          <p>{{ t('notifications.subtitle') }}</p>
        </div>
        <Button
          :label="t('notifications.markAll')"
          icon="pi pi-check"
          severity="secondary"
          :disabled="marking || (unreadNotifications === 0 && !rows.some((row) => !row.readAt))"
          @click="markRead()"
        />
      </header>
      <div class="notification-toolbar">
        <div class="notification-filters" role="group" :aria-label="t('notifications.title')">
          <button
            type="button"
            :disabled="marking"
            :aria-pressed="!unreadOnly"
            @click="unreadOnly = false"
          >
            {{ t('notifications.all') }}
          </button>
          <button
            type="button"
            :disabled="marking"
            :aria-pressed="unreadOnly"
            @click="unreadOnly = true"
          >
            {{ t('notifications.unread') }}
          </button>
        </div>
        <Button
          :label="t('notifications.refresh')"
          icon="pi pi-refresh"
          text
          :disabled="loading || marking"
          @click="load()"
        />
      </div>
      <p v-if="error" role="alert">{{ t('notifications.error') }}</p>
      <p v-if="actionError" role="alert">{{ t('notifications.actionError') }}</p>
      <p v-if="loading" role="status">{{ t('notifications.loading') }}</p>
      <p v-if="!loading && !error && !rows.length" class="notification-empty">
        {{ t(unreadOnly ? 'notifications.emptyUnread' : 'notifications.empty') }}
      </p>
      <p v-if="total !== null && rows.length" class="notification-total">
        {{ t('notifications.total', { count: total }) }}
      </p>
      <ul class="notification-list">
        <li v-for="row in rows" :key="row.id" :class="{ 'notification-unread': !row.readAt }">
          <span class="notification-icon" aria-hidden="true"
            ><i :class="row.readAt ? 'pi pi-check-circle' : 'pi pi-bell'"
          /></span>
          <div class="notification-content">
            <strong>{{
              t('notifications.kinds.' + row.kind, {
                actor: row.actorName || t('notifications.system'),
              })
            }}</strong>
            <p v-if="row.listingTitle">{{ row.listingTitle }}</p>
            <time :datetime="row.createdAt">{{ date(row.createdAt) }}</time>
            <div class="notification-actions">
              <RouterLink
                v-if="notificationTarget(row)"
                :to="notificationTarget(row)!"
                @click="!row.readAt && markRead([row.id])"
                >{{ t('notifications.open') }}</RouterLink
              >
              <button
                v-if="!row.readAt"
                type="button"
                :disabled="marking"
                @click="markRead([row.id])"
              >
                {{ t('notifications.markRead') }}
              </button>
            </div>
          </div>
          <span v-if="!row.readAt" class="notification-dot"
            ><span class="preview-sr-only">{{ t('notifications.unread') }}</span></span
          >
        </li>
      </ul>
      <Button
        v-if="more"
        :label="t('notifications.more')"
        severity="secondary"
        :disabled="loading || marking || error"
        @click="load(true)"
      />
    </section>
  </AppShell>
</template>
