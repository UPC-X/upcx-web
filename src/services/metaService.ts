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
export const metaService = {
  get: (signal?: AbortSignal) => apiRequest<MarketplaceMeta>('/meta', { signal }),
};
