<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Button from '@/components/ui/Button.vue';
import CatalogCard from '@/components/catalog/CatalogCard.vue';
import { marketplaceService } from '@/services/marketplaceService';
import { useProfilePage } from '@/features/profile/useProfilePage';
import { profileErrorKey } from '@/i18n/profileMessages';
import type { ListingStatus } from '@/types/marketplace';
const props = defineProps<{ mode: 'own' | 'saved' }>();
const { t } = useI18n();
const filter = ref<ListingStatus | ''>('');
const { rows, loading, more, total, error, load, retry } = useProfilePage(
  (limit, offset, signal) =>
    props.mode === 'own'
      ? marketplaceService.ownListingsPage(
          { limit, offset, ...(filter.value ? { status: filter.value } : {}) },
          signal,
        )
      : marketplaceService.favoritesPage({ limit, offset }, signal),
);
const statuses = ['available', 'paused', 'reserved', 'sold', 'withdrawn'] as const;
watch(filter, () => void load());
onMounted(() => void load());
</script>
<template>
  <section class="profile-card" :aria-busy="loading">
    <header class="profile-section-header">
      <h2>{{ t(mode === 'own' ? 'profile.publications' : 'profile.saved') }}</h2>
      <RouterLink
        class="preview-link-button"
        :to="{ name: mode === 'own' ? 'publication' : 'saved' }"
        >{{ t(mode === 'own' ? 'profile.create' : 'profile.savedLink') }}</RouterLink
      >
    </header>
    <div
      v-if="mode === 'own'"
      class="profile-status-filters"
      role="group"
      :aria-label="t('profile.filter')"
    >
      <button type="button" :aria-pressed="filter === ''" @click="filter = ''">
        {{ t('profile.all') }}
      </button>
      <button
        v-for="status in statuses"
        :key="status"
        type="button"
        :aria-pressed="filter === status"
        @click="filter = status"
      >
        {{ t('market.states.' + status) }}
      </button>
    </div>
    <p v-if="total !== null" class="profile-muted">
      {{ t('profile.listingCount', { count: total }) }}
    </p>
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
      {{
        t(
          filter
            ? 'profile.emptyFilter'
            : mode === 'own'
              ? 'profile.emptyOwn'
              : 'profile.emptySaved',
        )
      }}
    </p>
    <div class="profile-list">
      <CatalogCard
        v-for="item in rows"
        :key="item.id"
        :listing="item"
        production
        hide-save
        variant="profile"
        :saving="false"
        :to="{ name: mode === 'own' ? 'own-listing' : 'listing', params: { id: item.id } }"
      />
    </div>
    <footer class="profile-section-actions">
      <Button
        v-if="more"
        :label="t('profile.more')"
        severity="secondary"
        :disabled="loading || error !== null"
        @click="load(true)"
      />
      <Button :label="t('profile.refresh')" text :disabled="loading" @click="load()" />
      <RouterLink v-if="mode === 'own'" :to="{ name: 'my-listings' }">{{
        t('profile.manage')
      }}</RouterLink>
    </footer>
  </section>
</template>
