<script setup lang="ts">
import { computed, onScopeDispose, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import { currentStudent } from '@/services/authService';
import { setLocale } from '@/i18n';
import StudentReputation from '@/components/closeout/StudentReputation.vue';
import ProfileListings from '@/components/profile/ProfileListings.vue';
import ProfileConversations from '@/components/profile/ProfileConversations.vue';
import ProfileHistory from '@/components/profile/ProfileHistory.vue';
import ProfileAccountForm from '@/components/profile/ProfileAccountForm.vue';
import ProfileAccountDeletion from '@/components/profile/ProfileAccountDeletion.vue';
import ProfileBlocks from '@/components/profile/ProfileBlocks.vue';
import ProfileMeasurement from '@/components/profile/ProfileMeasurement.vue';
import { installCloseoutMessages } from '@/i18n/closeoutMessages';
import { installProfileMessages } from '@/i18n/profileMessages';
import '@/assets/styles/closeout.css';
import '@/assets/styles/profile.css';
installCloseoutMessages();
installProfileMessages();
const { t, locale } = useI18n();
const route = useRoute();
const menuOpen = ref(false);
const desktopMedia = window.matchMedia('(min-width: 701px)');
const desktop = ref(desktopMedia.matches);
function resize(event: MediaQueryListEvent) {
  desktop.value = event.matches;
}
desktopMedia.addEventListener('change', resize);
onScopeDispose(() => desktopMedia.removeEventListener('change', resize));
function toggleMenu(event: Event) {
  if (!desktop.value) menuOpen.value = (event.target as HTMLDetailsElement).open;
}
const sections = [
  { id: '', key: 'home', icon: 'pi-user' },
  { id: 'publicaciones', key: 'publications', icon: 'pi-shopping-bag' },
  { id: 'conversaciones', key: 'conversations', icon: 'pi-comment' },
  { id: 'historial', key: 'history', icon: 'pi-clock' },
  { id: 'guardados', key: 'saved', icon: 'pi-heart' },
  { id: 'reputacion', key: 'reputation', icon: 'pi-star' },
  { id: 'preferencias', key: 'preferences', icon: 'pi-pencil' },
  { id: 'bloqueos', key: 'blocks', icon: 'pi-ban' },
];
const section = computed(
  () => sections.find((item) => item.id === route.query.section) ?? sections[0]!,
);
const initials = computed(
  () =>
    currentStudent.value?.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('') ?? '',
);
function language(event: Event) {
  setLocale((event.target as HTMLSelectElement).value === 'en_US' ? 'en_US' : 'es_419');
}
</script>
<template>
  <AppShell v-slot="{ requestLogout }">
    <p class="preview-breadcrumb">
      <RouterLink :to="{ name: 'catalog' }">{{ t('preview.marketplace') }}</RouterLink> /
      {{ t('profile.' + section.key) }}
    </p>
    <section class="preview-heading profile-heading">
      <p class="preview-eyebrow">{{ t('profile.eyebrow') }}</p>
      <h1 id="page-title" tabindex="-1">{{ t('profile.title') }}</h1>
      <p>{{ t('profile.subtitle') }}</p>
    </section>
    <div v-if="currentStudent" class="profile-layout">
      <aside class="profile-card profile-sidebar">
        <div class="profile-sidebar-identity">
          <span class="preview-avatar" aria-hidden="true">{{ initials }}</span>
          <div>
            <strong>{{ currentStudent.name }}</strong>
            <p>{{ t('profile.verified') }}</p>
          </div>
        </div>
        <details :open="desktop || menuOpen" @toggle="toggleMenu">
          <summary>
            {{ t('profile.navigation') }}<i class="pi pi-angle-down" aria-hidden="true" />
          </summary>
          <nav :aria-label="t('profile.navigation')">
            <RouterLink
              v-for="item in sections"
              :key="item.key"
              @click="menuOpen = false"
              :to="{ name: 'profile', query: item.id ? { section: item.id } : {} }"
              :aria-current="section.id === item.id ? 'page' : undefined"
              ><i :class="['pi', item.icon]" aria-hidden="true" />{{
                t('profile.' + item.key)
              }}</RouterLink
            >
            <button type="button" @click="requestLogout">
              <i class="pi pi-sign-out" aria-hidden="true" />{{ t('profile.logout') }}
            </button>
          </nav>
        </details>
      </aside>
      <div class="profile-content">
        <template v-if="section.id === ''">
          <section class="profile-card profile-identity">
            <span class="preview-avatar profile-avatar" aria-hidden="true">{{ initials }}</span>
            <div>
              <h2>{{ currentStudent.name }}</h2>
              <span class="profile-verified"
                ><i class="pi pi-shield" aria-hidden="true" />{{ t('profile.verified') }}</span
              >
              <p class="profile-email">{{ currentStudent.email }}</p>
              <p class="profile-muted">{{ t('profile.community') }}</p>
            </div>
          </section>
          <section class="profile-card">
            <h2>{{ t('profile.activity') }}</h2>
            <div class="profile-shortcuts">
              <RouterLink
                v-for="item in sections.slice(1, 6)"
                :key="item.id"
                class="preview-link-button"
                :to="{ name: 'profile', query: { section: item.id } }"
                ><i :class="['pi', item.icon]" aria-hidden="true" />{{
                  t('profile.' + item.key)
                }}</RouterLink
              ><button type="button" class="profile-logout" @click="requestLogout">
                <i class="pi pi-sign-out" aria-hidden="true" />{{ t('profile.logout') }}
              </button>
            </div>
            <aside class="preview-safety">
              <i class="pi pi-shield" aria-hidden="true" />
              <div>
                <strong>{{ t('profile.roleTitle') }}</strong>
                <p>{{ t('profile.roleHelp') }}</p>
              </div>
            </aside>
          </section>
        </template>
        <ProfileListings
          v-if="section.id === 'publicaciones' || section.id === 'guardados'"
          :key="section.id"
          :mode="section.id === 'publicaciones' ? 'own' : 'saved'"
        />
        <ProfileConversations v-if="section.id === 'conversaciones'" />
        <ProfileHistory v-if="section.id === 'historial'" />
        <ProfileBlocks v-if="section.id === 'bloqueos'" />
        <section
          v-if="section.id === '' || section.id === 'reputacion'"
          class="profile-card profile-reputation"
        >
          <StudentReputation
            :id="currentStudent.id"
            :show-breakdown="section.id === 'reputacion'"
          />
        </section>
        <section v-if="section.id === 'preferencias'" class="profile-card">
          <h2>{{ t('profile.preferences') }}</h2>
          <dl class="profile-account-details">
            <div>
              <dt>{{ t('profile.email') }}</dt>
              <dd class="profile-email">{{ currentStudent.email }}</dd>
            </div>
          </dl>
          <p class="profile-muted">{{ t('profile.emailHelp') }}</p>
          <ProfileAccountForm />
          <label class="profile-language-label" for="profile-language">{{
            t('profile.localLanguage')
          }}</label>
          <select
            id="profile-language"
            :value="locale"
            aria-describedby="profile-language-help"
            @change="language"
          >
            <option value="es_419">{{ t('profile.spanish') }}</option>
            <option value="en_US">{{ t('profile.english') }}</option>
          </select>
          <p id="profile-language-help" class="profile-muted">{{ t('profile.localHelp') }}</p>
          <ProfileMeasurement />
          <ProfileAccountDeletion />
        </section>
      </div>
    </div>
  </AppShell>
</template>
