<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { apiAudioRequest } from '@/services/apiClient';
import { voiceClock } from '@/features/chats/useVoiceRecorder';
// A voice note is private: its audio is read with the session the first time it plays.
const props = defineProps<{ messageId: string; durationMs: number }>();
const { t } = useI18n();
const url = ref('');
const state = ref<'idle' | 'loading' | 'failed'>('idle');
const player = ref<HTMLAudioElement>();
const controller = new AbortController();
async function play() {
  if (url.value || state.value === 'loading') return;
  state.value = 'loading';
  try {
    const blob = await apiAudioRequest(
      `/messages/${encodeURIComponent(props.messageId)}/voice`,
      controller.signal,
    );
    url.value = URL.createObjectURL(blob);
    state.value = 'idle';
    await nextTick();
    void player.value?.play().catch(() => {});
  } catch {
    if (!controller.signal.aborted) state.value = 'failed';
  }
}
onBeforeUnmount(() => {
  controller.abort();
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>
<template>
  <div class="chat-voice">
    <audio
      v-if="url"
      ref="player"
      :src="url"
      controls
      preload="auto"
      :aria-label="t('chat.voiceNote')"
    />
    <button
      v-else
      type="button"
      class="chat-voice-play"
      :disabled="state === 'loading'"
      :aria-busy="state === 'loading' || undefined"
      @click="play"
    >
      <i
        class="pi"
        :class="state === 'loading' ? 'pi-spin pi-spinner' : 'pi-play'"
        aria-hidden="true"
      /><span>{{ t('chat.playVoice') }}</span
      ><span class="chat-voice-length">{{ voiceClock(durationMs) }}</span>
    </button>
    <p v-if="state === 'failed'" class="chat-voice-error" role="alert">
      {{ t('chat.voiceUnavailable') }}
    </p>
  </div>
</template>
