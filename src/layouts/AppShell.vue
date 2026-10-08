<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { setLocale } from '@/i18n';
import { installMarketplaceMessages } from '@/i18n/marketplaceMessages';
import { authService, currentStudent } from '@/services/authService';
import { ref } from 'vue';
import '@/assets/styles/marketplace.css';
import '@/assets/styles/listing-detail.css';
import '@/assets/styles/publication.css';
installMarketplaceMessages();
const { t, locale } = useI18n();
const route = useRoute(),
  router = useRouter();
const initials = computed(
  () =>
    currentStudent.value?.name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('') ?? '',
);
const busy = ref(false),
  error = ref(false);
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
async function logout() {
  if (busy.value) return;
  busy.value = true;
  error.value = false;
  try {
    await authService.logout();
    await router.replace({ name: 'login' });
  } catch {
    error.value = true;
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="preview-page">
    <a class="skip-link" href="#main-content">{{ t('app.skipToContent') }}</a>
    <header class="preview-header">
      <RouterLink class="preview-brand" :to="{ name: 'catalog' }" aria-label="UPC-X"
        ><span aria-hidden="true">X</span>UPC-X</RouterLink
      >
      <div class="preview-persona">
        <span class="preview-avatar" aria-hidden="true">{{ initials }}</span>
        <div>
          <strong>{{ currentStudent?.name }}</strong>
          <p>{{ currentStudent?.email }}</p>
        </div>
      </div>
      <nav class="preview-nav" :aria-label="t('preview.navigation')">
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
          }}</span></RouterLink
        >
      </nav>
    </header>
    <main id="main-content" class="preview-main" tabindex="-1">
      <p v-if="error" role="alert">{{ t('market.error') }}</p>
      <slot />
    </main>
    <footer class="preview-footer">
      <p>UPC-X · {{ t('app.footer') }}</p>
      <nav>
        <button type="button" @click="setLocale(locale === 'en_US' ? 'es_419' : 'en_US')">
          {{ t('app.language') }}</button
        ><button type="button" :disabled="busy" @click="logout">{{ t('market.logout') }}</button>
      </nav>
    </footer>
  </div>
</template>
