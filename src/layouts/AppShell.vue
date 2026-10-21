<script setup lang="ts">
import { computed, onUnmounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { setLocale } from '@/i18n';
import { installMarketplaceMessages } from '@/i18n/marketplaceMessages';
import { currentStudent } from '@/services/authService';
import { unreadConversations, watchUnread } from '@/features/chats/unreadStore';
import LogoutConfirmation from '@/components/profile/LogoutConfirmation.vue';
import { installProfileMessages } from '@/i18n/profileMessages';
import { installHelpTermsMessages } from '@/i18n/helpTermsMessages';
import { installChatMessages } from '@/i18n/chatMessages';
import { ref } from 'vue';
import '@/assets/styles/marketplace.css';
import '@/assets/styles/listing-detail.css';
import '@/assets/styles/publication.css';
installMarketplaceMessages();
installProfileMessages();
installHelpTermsMessages();
// The unread badge is on every page, not only in the chats.
installChatMessages();
defineProps<{ publicPage?: boolean }>();
const { t, locale } = useI18n();
const route = useRoute();
const initials = computed(
  () =>
    currentStudent.value?.name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('') ?? '',
);
const logoutVisible = ref(false);
function requestLogout() {
  logoutVisible.value = true;
}
let releaseUnread: (() => void) | undefined;
watch(
  currentStudent,
  (student) => {
    releaseUnread?.();
    releaseUnread = student ? watchUnread() : undefined;
  },
  { immediate: true },
);
onUnmounted(() => releaseUnread?.());
const navigation = [
  { name: 'catalog', key: 'home', icon: 'pi-home' },
  { name: 'saved', key: 'saved', icon: 'pi-heart' },
  { name: 'chats', key: 'chats', icon: 'pi-comment' },
  { name: 'publication', key: 'publish', icon: 'pi-plus' },
  { name: 'profile', key: 'profile', icon: 'pi-user' },
];
function active(name: string) {
  if (name === 'chats')
    return route.name === 'chats' || String(route.name).startsWith('conversation');
  return name === 'publication'
    ? String(route.name).startsWith('publication')
    : route.name === name;
}
</script>
<template>
  <div class="preview-page">
    <a class="skip-link" href="#main-content">{{ t('app.skipToContent') }}</a>
    <header class="preview-header">
      <RouterLink class="preview-brand" :to="{ name: 'catalog' }" aria-label="UPC-X"
        ><span aria-hidden="true">X</span>UPC-X</RouterLink
      >
      <div v-if="currentStudent" class="preview-persona">
        <span class="preview-avatar" aria-hidden="true">{{ initials }}</span>
        <div>
          <strong>{{ currentStudent?.name }}</strong>
          <p>{{ currentStudent?.email }}</p>
        </div>
      </div>
      <nav
        v-if="!publicPage || currentStudent"
        class="preview-nav"
        :aria-label="t('preview.navigation')"
      >
        <RouterLink
          v-for="item in navigation"
          :key="item.name"
          class="preview-nav__item"
          :class="{
            'preview-nav__item--active': active(item.name),
            'preview-nav__item--publish': item.name === 'publication',
          }"
          :to="{ name: item.name }"
          :aria-current="active(item.name) ? 'page' : undefined"
          ><i :class="'pi ' + item.icon" aria-hidden="true" /><span>{{
            t('preview.' + item.key)
          }}</span
          ><span
            v-if="item.name === 'chats' && unreadConversations > 0"
            class="preview-nav__badge"
            aria-hidden="true"
            >{{ unreadConversations }}</span
          ><span v-if="item.name === 'chats' && unreadConversations > 0" class="preview-sr-only">{{
            t('chat.unreadCount', { count: unreadConversations })
          }}</span></RouterLink
        >
      </nav>
      <nav v-else class="preview-nav" :aria-label="t('information.navigation')">
        <RouterLink
          class="preview-nav__item"
          :class="{ 'preview-nav__item--active': route.name === 'help' }"
          :to="{ name: 'help' }"
          :aria-current="route.name === 'help' ? 'page' : undefined"
          >{{ t('information.help') }}</RouterLink
        >
        <RouterLink
          class="preview-nav__item"
          :class="{ 'preview-nav__item--active': route.name === 'terms' }"
          :to="{ name: 'terms' }"
          :aria-current="route.name === 'terms' ? 'page' : undefined"
          >{{ t('information.terms') }}</RouterLink
        >
        <RouterLink class="preview-nav__item" :to="{ name: 'login' }">{{
          t('auth.loginLink')
        }}</RouterLink>
      </nav>
    </header>
    <main id="main-content" class="preview-main" tabindex="-1">
      <slot :requestLogout="requestLogout" />
    </main>
    <footer class="preview-footer">
      <p>UPC-X · {{ t('app.footer') }}</p>
      <nav :aria-label="t('information.resources')">
        <RouterLink :to="{ name: 'help' }">{{ t('information.help') }}</RouterLink>
        <RouterLink :to="{ name: 'terms' }">{{ t('information.terms') }}</RouterLink>
        <RouterLink :to="{ name: 'support' }">{{ t('information.support') }}</RouterLink>
        <button type="button" @click="setLocale(locale === 'en_US' ? 'es_419' : 'en_US')">
          {{ t('app.language') }}</button
        ><button
          v-if="currentStudent"
          type="button"
          :disabled="logoutVisible"
          @click="requestLogout"
        >
          {{ t('market.logout') }}
        </button>
      </nav>
    </footer>
    <LogoutConfirmation v-model="logoutVisible" />
  </div>
</template>

<style scoped>
.preview-footer a {
  color: var(--upcx-primary);
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
}
.preview-footer a,
.preview-footer button {
  display: inline-flex;
  align-items: center;
  min-height: 48px;
  cursor: pointer;
}
.preview-footer button:disabled {
  cursor: not-allowed;
}
.preview-nav__badge {
  display: inline-grid;
  min-width: 20px;
  height: 20px;
  margin-left: 4px;
  padding: 0 6px;
  place-items: center;
  border-radius: 999px;
  background: var(--upcx-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}
@media (max-width: 700px) {
  .preview-footer a {
    font-size: 11px;
  }
}
</style>
