<script setup lang="ts">
import { computed, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { setLocale } from '@/i18n';
import { previewPersona } from '@/mocks/catalog';
import { useRoute } from 'vue-router';
import './catalog.css';
import './saved-detail.css';
import { installSavedDetailMessages } from './savedDetailMessages';
installSavedDetailMessages();

const { t, locale } = useI18n();
const route = useRoute();
const props = defineProps<{ persona?: { name: string; initials: string; unreadChats: number } }>();
const persona = computed(() => props.persona ?? previewPersona);
function active(key: string) {
  const publishing = ['preview-publication', 'preview-publication-review'].includes(
    String(route.name),
  );
  return key === 'publish'
    ? publishing
    : key === 'saved'
      ? route.name === 'preview-saved'
      : key === 'home' && !publishing && route.name !== 'preview-saved';
}
const navigation = [
  { key: 'home', icon: 'pi-home' },
  { key: 'saved', icon: 'pi-heart' },
  { key: 'publish', icon: 'pi-plus' },
  { key: 'chats', icon: 'pi-comment' },
  { key: 'profile', icon: 'pi-user' },
] as const;
let robots: HTMLMetaElement | null = null;
let previousRobots: string | null = null;
let ownedRobots = false;
onMounted(() => {
  robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (robots) previousRobots = robots.getAttribute('content');
  else {
    robots = document.createElement('meta');
    robots.name = 'robots';
    document.head.append(robots);
    ownedRobots = true;
  }
  robots.content = 'noindex,nofollow';
  void nextTick(() => document.getElementById('preview-title')?.focus({ preventScroll: true }));
});
onBeforeUnmount(() => {
  if (ownedRobots) robots?.remove();
  else if (robots && previousRobots !== null) robots.content = previousRobots;
  else robots?.removeAttribute('content');
});
</script>

<template>
  <div class="preview-page">
    <a class="skip-link" href="#preview-content">{{ t('app.skipToContent') }}</a>
    <aside class="preview-banner" :aria-label="t('preview.banner')">
      <div>
        <strong>{{ t('preview.banner') }}</strong
        ><span>{{ t('preview.disclaimer') }}</span>
      </div>
      <div class="preview-banner__actions">
        <button
          type="button"
          :aria-label="t('preview.language')"
          @click="setLocale(locale === 'en_US' ? 'es_419' : 'en_US')"
        >
          <i class="pi pi-globe" aria-hidden="true" /><span>{{ t('preview.switchLanguage') }}</span>
        </button>
        <RouterLink :to="{ name: 'register' }">{{ t('preview.exit') }}</RouterLink>
      </div>
    </aside>
    <header class="preview-header">
      <RouterLink class="preview-brand" :to="{ name: 'preview-catalog' }" aria-label="UPC-X"
        ><img src="/ticket-x.svg" width="34" height="34" alt="" />UPC-X</RouterLink
      >
      <div class="preview-persona">
        <span class="preview-avatar" aria-hidden="true">{{ persona.initials }}</span>
        <div>
          <strong>{{ persona.name }}</strong>
          <p>{{ t('preview.verified') }}</p>
        </div>
      </div>
      <nav class="preview-nav" :aria-label="t('preview.navigation')">
        <template v-for="item in navigation" :key="item.key">
          <RouterLink
            v-if="item.key === 'home' || item.key === 'saved' || item.key === 'publish'"
            class="preview-nav__item"
            :class="{
              'preview-nav__item--active': active(item.key),
              'preview-nav__item--publish': item.key === 'publish',
            }"
            :to="{
              name:
                item.key === 'home'
                  ? 'preview-catalog'
                  : item.key === 'saved'
                    ? 'preview-saved'
                    : 'preview-publication',
            }"
            :aria-current="active(item.key) ? 'page' : undefined"
            ><i :class="'pi ' + item.icon" aria-hidden="true" /><template
              v-if="item.key === 'publish'"
              ><span class="preview-publish-desktop">{{ t('preview.publish') }}</span
              ><span class="preview-publish-mobile">{{
                t('preview.publishMobile')
              }}</span></template
            ><template v-else>{{ t('preview.' + item.key) }}</template></RouterLink
          >
          <button
            v-else
            class="preview-nav__item"
            type="button"
            disabled
            :title="t('preview.pending')"
          >
            <span
              ><i :class="'pi ' + item.icon" aria-hidden="true" /><span
                v-if="item.key === 'chats'"
                class="preview-chat-count"
                >{{ persona.unreadChats }}</span
              ></span
            >
            <span>{{ t('preview.' + item.key) }}</span>
          </button>
        </template>
      </nav>
    </header>
    <main id="preview-content" class="preview-main" tabindex="-1"><slot /></main>
    <footer class="preview-footer">
      <p>{{ t('preview.copyright', { year: new Date().getFullYear() }) }}</p>
      <nav :aria-label="t('auth.resources')">
        <button
          v-for="key in ['help', 'terms', 'support']"
          :key="key"
          type="button"
          disabled
          :title="t('preview.pending')"
        >
          {{ t('preview.' + key) }}
        </button>
      </nav>
    </footer>
  </div>
</template>
