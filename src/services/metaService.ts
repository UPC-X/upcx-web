import { acceptLanguage } from '@/i18n';
import { apiRequest } from './apiClient';

export interface MetaOption {
  value: string;
  label: string;
}
export interface MarketplaceMeta {
  campus_options?: MetaOption[];
  category_options?: MetaOption[];
  condition_options?: MetaOption[];
  type_options?: MetaOption[];
  suggested_meeting_points?: Record<string, string[]>;
  suggested_meeting_point_options?: Record<string, MetaOption[]>;
}
const cache = new Map<string, { at: number; value: MarketplaceMeta }>();
const inflight = new Map<string, Promise<MarketplaceMeta>>();
export const metaService = {
  async get(signal?: AbortSignal) {
    signal?.throwIfAborted();
    const language = acceptLanguage();
    const previous = cache.get(language);
    if (previous && Date.now() - previous.at < 3600_000) return previous.value;
    let pending = inflight.get(language);
    if (!pending) {
      pending = apiRequest<MarketplaceMeta>('/meta')
        .then((value) => {
          cache.set(language, { at: Date.now(), value });
          return value;
        })
        .finally(() => inflight.delete(language));
      inflight.set(language, pending);
    }
    const value = await pending;
    signal?.throwIfAborted();
    return value;
  },
};
