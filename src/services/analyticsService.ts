import { ref, watch } from 'vue';
import { apiRequest } from './apiClient';
import { currentStudent } from './authService';

/**
 * Product measurement of the report (sections 8.2.8 and 8.3.1). Events go only to the UPC-X API, which checks them
 * against the plan and forwards them to PostHog; nothing is queued before the student agrees to take part.
 */
export type Variant = 'A' | 'B';
export interface AnalyticsState {
  consent: boolean;
  version: string;
  current_version: string;
  experiments: Record<string, Variant>;
}
type Properties = Record<string, string | number | boolean>;
interface QueuedEvent {
  id: string;
  name: string;
  occurredAt: string;
  properties: Properties;
}

export const CONTACT_EXPERIMENT = 'ex02_contacto';
export const analyticsState = ref<AnalyticsState | null>(null);

const MAX_BATCH = 20;
let loading: Promise<AnalyticsState | null> | undefined;
let queue: QueuedEvent[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
const exposed = new Set<string>();

function forget() {
  analyticsState.value = null;
  loading = undefined;
  queue = [];
  exposed.clear();
  if (timer) clearTimeout(timer);
  timer = undefined;
}
watch(currentStudent, (now, before) => {
  if (now?.id !== before?.id) forget();
});

function schedule() {
  if (queue.length >= MAX_BATCH) void analyticsService.flush();
  else timer ??= setTimeout(() => void analyticsService.flush(), 5_000);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void analyticsService.flush(true);
  });
}

export const analyticsService = {
  /** Reads the decision once per session; a failure leaves the usual screens and measures nothing. */
  ensureLoaded() {
    if (!currentStudent.value) return Promise.resolve(null);
    loading ??= apiRequest<AnalyticsState>('/me/analytics', { cache: 'no-store' })
      .then((state) => (analyticsState.value = state))
      .catch(() => {
        loading = undefined;
        return null;
      });
    return loading;
  },
  async decide(consent: boolean) {
    const version = analyticsState.value?.current_version;
    const state = await apiRequest<AnalyticsState>('/me/analytics', {
      method: 'PUT',
      body: JSON.stringify(consent ? { consent, version } : { consent }),
    });
    if (!state.consent) queue = [];
    exposed.clear();
    analyticsState.value = state;
    loading = Promise.resolve(state);
    return state;
  },
  /** Without consent every student sees the usual screen, which is condition A. */
  variant(experiment: string): Variant {
    const state = analyticsState.value;
    return state?.consent ? (state.experiments[experiment] ?? 'A') : 'A';
  },
  /** The first time a participant sees the condition in this session. */
  exposed(experiment: string) {
    if (!analyticsState.value?.consent || exposed.has(experiment)) return;
    exposed.add(experiment);
    this.track('experiment_exposed', { experiment, variant: this.variant(experiment) });
  },
  track(name: string, properties: Properties = {}) {
    if (!analyticsState.value?.consent) return;
    queue.push({ id: crypto.randomUUID(), name, occurredAt: new Date().toISOString(), properties });
    schedule();
  },
  /** Sends what is queued; a batch that fails is kept for the next try, with the same ids. */
  async flush(leaving = false) {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (!queue.length || !analyticsState.value?.consent) return;
    const batch = queue.slice(0, MAX_BATCH);
    queue = queue.slice(batch.length);
    try {
      await apiRequest<{ accepted: number }>('/me/analytics/events', {
        method: 'POST',
        keepalive: leaving,
        body: JSON.stringify({ events: batch }),
      });
    } catch {
      if (!leaving) queue = [...batch, ...queue].slice(0, 100);
    }
    if (queue.length) schedule();
  },
};
