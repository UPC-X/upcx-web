<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { marketplaceService } from '@/services/marketplaceService';
import type { Conversation } from '@/types/chat';
const props = defineProps<{ conversation: Conversation; participant?: string }>();
const { t, locale } = useI18n();
const image = ref('');
const price = computed(() =>
  new Intl.NumberFormat(locale.value === 'en_US' ? 'en-US' : 'es-PE', {
    style: 'currency',
    currency: 'PEN',
  }).format(props.conversation.price),
);
let controller: AbortController | undefined;
watch(
  () => props.conversation.listingId,
  async (id) => {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    image.value = '';
    try {
      const listing = await marketplaceService.listing(id, request.signal);
      if (!request.signal.aborted) image.value = listing.image.src;
    } catch {
      /* The conversation remains available when its listing cannot be opened. */
    }
  },
  { immediate: true },
);
onScopeDispose(() => controller?.abort());
</script>
<template>
  <aside class="chat-context" :aria-label="t('chat.context')">
    <p class="preview-eyebrow">{{ t('chat.context') }}</p>
    <img v-if="image" :src="image" :alt="t('market.image')" @error="image = ''" />
    <div v-else class="chat-image-placeholder">
      <i class="pi pi-image" aria-hidden="true" /><span>{{ t('chat.imageUnavailable') }}</span>
    </div>
    <h2>{{ conversation.title }}</h2>
    <strong class="chat-price">{{ price }}</strong>
    <dl>
      <div v-if="participant">
        <dt>{{ t('deal.participant') }}</dt>
        <dd>{{ participant }}</dd>
      </div>
      <div>
        <dt>{{ t('chat.campus') }}</dt>
        <dd>{{ conversation.campus }}</dd>
      </div>
      <div>
        <dt>{{ t('chat.status') }}</dt>
        <dd>{{ t('market.states.' + conversation.listingStatus) }}</dd>
      </div>
    </dl>
    <slot />
    <aside class="preview-safety">
      <i class="pi pi-shield" aria-hidden="true" />
      <div>
        <strong>{{ t('chat.payment') }}</strong>
        <p>{{ t('chat.paymentDescription') }}</p>
      </div>
    </aside>
  </aside>
</template>
