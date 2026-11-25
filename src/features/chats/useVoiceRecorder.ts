import { onScopeDispose, ref } from 'vue';
/** Mirrors the API: a voice note lasts from half a second to two minutes. */
export const MIN_VOICE_MS = 500;
export const MAX_VOICE_MS = 120_000;
// The API accepts the containers browsers record: WebM (Chromium), Ogg (Firefox) and MP4 (Safari).
const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
export function voiceRecordingSupported() {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia
  );
}
/** "0:07", "1:42". */
export function voiceClock(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
export type RecorderState = 'idle' | 'starting' | 'recording';
/** Records one voice note at a time; two minutes send it by themselves. */
export function useVoiceRecorder(onRecorded: (file: Blob, durationMs: number) => void) {
  const state = ref<RecorderState>('idle');
  const elapsed = ref(0);
  const denied = ref(false);
  const tooShort = ref(false);
  let recorder: MediaRecorder | undefined;
  let stream: MediaStream | undefined;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let keep = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  function release() {
    clearInterval(timer);
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
    recorder = undefined;
    chunks = [];
    state.value = 'idle';
  }
  async function start() {
    if (state.value !== 'idle' || !voiceRecordingSupported()) return;
    denied.value = false;
    tooShort.value = false;
    state.value = 'starting';
    let granted: MediaStream;
    try {
      granted = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      denied.value = true;
      release();
      return;
    }
    // Discarded while the browser asked for the microphone.
    if (state.value !== 'starting') {
      granted.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = granted;
    const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported?.(type));
    const current = new MediaRecorder(granted, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: 48_000,
    });
    recorder = current;
    chunks = [];
    keep = false;
    current.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    current.onstop = () => {
      const length = Math.min(MAX_VOICE_MS, Date.now() - startedAt);
      const type = (current.mimeType || mimeType || 'audio/webm').split(';')[0]!;
      const file = new Blob(chunks, { type });
      const send = keep;
      release();
      if (!send) return;
      if (length < MIN_VOICE_MS || !file.size) {
        tooShort.value = true;
        return;
      }
      onRecorded(file, length);
    };
    startedAt = Date.now();
    elapsed.value = 0;
    current.start();
    state.value = 'recording';
    timer = setInterval(() => {
      elapsed.value = Date.now() - startedAt;
      if (elapsed.value >= MAX_VOICE_MS) finish(true);
    }, 250);
  }
  function finish(send: boolean) {
    if (state.value === 'starting') return release();
    if (state.value !== 'recording' || !recorder) return;
    keep = send;
    clearInterval(timer);
    if (recorder.state === 'inactive') release();
    else recorder.stop();
  }
  onScopeDispose(() => {
    keep = false;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    release();
  });
  return {
    state,
    elapsed,
    denied,
    tooShort,
    start,
    send: () => finish(true),
    discard: () => finish(false),
  };
}
