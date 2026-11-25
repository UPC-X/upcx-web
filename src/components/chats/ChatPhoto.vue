<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiImageRequest } from '@/services/apiClient';
// The photo of a message is private: it is read with the session, never through a public image URL.
const props = defineProps<{ messageId: string }>();
const { t } = useI18n();
const url = ref('');
const failed = ref(false);
const controller = new AbortController();
let disposed = false;
onMounted(async () => {
  try {
    const blob = await apiImageRequest(
      `/messages/${encodeURIComponent(props.messageId)}/photo`,
      controller.signal,
    );
    if (!disposed) url.value = URL.createObjectURL(blob);
  } catch {
    if (!disposed) failed.value = true;
  }
});
onBeforeUnmount(() => {
  disposed = true;
  controller.abort();
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>
<template>
  <a v-if="url" class="chat-photo" :href="url" target="_blank" rel="noopener">
    <img :src="url" :alt="t('chat.photo')" />
  </a>
  <p v-else class="chat-photo chat-photo--waiting" :aria-busy="!failed || undefined">
    {{ failed ? t('chat.photoUnavailable') : t('chat.photo') }}
  </p>
</template>
