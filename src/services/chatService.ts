import { apiRequest, apiRequestPage, apiConditionalRequest } from './apiClient';
import { mapConversation, mapConversationSummary, mapMessage } from '@/mappers/chat';
import { onSessionCleared } from './authService';
import { notifyListingsChanged } from './listingChanges';
import type { Conversation } from '@/types/chat';
import type { ApiConversationSummary, ApiConversationDetail, ApiMessage } from '@/types/chat';
export interface ConversationQuery {
  listing_id?: string;
  unread?: boolean;
}
const path = (id: string) => '/conversations/' + encodeURIComponent(id);
export async function requestConversation(path: string, init: RequestInit = {}) {
  return mapConversation(await apiRequest<ApiConversationDetail>(path, init));
}
/** A step of a deal can reserve or sell its listing, which the remembered lists still show as before. */
export async function requestDealStep(path: string, init: RequestInit) {
  const conversation = await requestConversation(path, init);
  notifyListingsChanged();
  return conversation;
}
const validators = new Map<string, string>();
onSessionCleared(() => validators.clear());
async function conversation(
  id: string,
  signal?: AbortSignal,
  includeMessages?: true,
): Promise<Conversation>;
async function conversation(
  id: string,
  signal: AbortSignal | undefined,
  includeMessages: false,
): Promise<Conversation | null>;
async function conversation(
  id: string,
  signal?: AbortSignal,
  includeMessages = true,
): Promise<Conversation | null> {
  if (includeMessages) {
    validators.delete(id);
    return requestConversation(path(id), { signal, cache: 'no-store' });
  }
  const result = await apiConditionalRequest<ApiConversationDetail>(
    path(id) + '?include_messages=false',
    validators.get(id),
    signal,
  );
  if (result.etag) validators.set(id, result.etag);
  return result.data ? mapConversation(result.data) : null;
}
export const chatService = {
  async conversations(limit = 30, offset = 0, signal?: AbortSignal) {
    return (await this.conversationsPage(limit, offset, signal)).items;
  },
  async conversationsPage(
    limit = 30,
    offset = 0,
    signal?: AbortSignal,
    query: ConversationQuery = {},
  ) {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    for (const [key, value] of Object.entries(query))
      if (value !== undefined && value !== '') params.set(key, String(value));
    const page = await apiRequestPage<ApiConversationSummary[]>('/conversations?' + params, {
      signal,
      cache: 'no-store',
    });
    return { items: page.data.map(mapConversationSummary), total: page.total };
  },
  conversation,
  /** A validator only holds once the messages that came with it are on screen. */
  forgetValidator(id: string) {
    validators.delete(id);
  },
  async messages(id: string, after?: string, signal?: AbortSignal) {
    const params = new URLSearchParams({ limit: '100' });
    if (after) params.set('after', after);
    return (
      await apiRequest<ApiMessage[]>(path(id) + '/messages?' + params, {
        signal,
        cache: 'no-store',
      })
    ).map(mapMessage);
  },
  async markRead(id: string) {
    await apiRequest(path(id) + '/read', { method: 'POST' });
  },
  async send(
    id: string,
    content: string,
    signal?: AbortSignal,
    clientId?: string,
    replyTo?: string,
  ) {
    const result = await apiRequest<ApiMessage | ApiConversationDetail>(
      path(id) + '/messages?return=message',
      {
        method: 'POST',
        body: JSON.stringify({
          content,
          ...(clientId ? { clientId } : {}),
          ...(replyTo ? { replyTo } : {}),
        }),
        signal,
      },
    );
    // Older API versions ignore the optional return mode and still return the conversation.
    return 'messages' in result ? mapConversation(result) : mapMessage(result);
  },
  /** A photo or a voice note for the conversation; the API answers with the stored message. */
  async attach(
    id: string,
    kind: 'photos' | 'voice-notes',
    file: Blob,
    fields: Record<string, string>,
    signal?: AbortSignal,
  ) {
    const form = new FormData();
    const subtype = file.type.split(';')[0]!.split('/')[1] ?? '';
    form.append(
      'file',
      file,
      kind === 'photos' ? 'foto.jpg' : 'nota.' + (subtype === 'mp4' ? 'm4a' : subtype || 'webm'),
    );
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    return mapMessage(
      await apiRequest<ApiMessage>(path(id) + '/' + kind, { method: 'POST', body: form, signal }),
    );
  },
};
