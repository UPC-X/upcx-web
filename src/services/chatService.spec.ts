import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatService } from './chatService';
import { ApiError, onUnauthorized, resetRuntimeConfigForTests } from './apiClient';
import { participantName } from '@/types/chat';
const fetcher = vi.fn();
const summary = {
  id: 'chat',
  listing_id: 'listing',
  buyer_id: 'buyer',
  title: 'Libro',
  seller_name: 'Ana',
  buyer_name: 'Bruno',
  created_at: '2026-10-08T10:00:00Z',
  last_activity_at: '2026-10-08T11:00:00Z',
};
const detail = {
  ...summary,
  seller_id: 'seller',
  campus: 'Villa',
  price: 12,
  listing_status: 'available',
  messages: [
    {
      id: 'message',
      conversation_id: 'chat',
      sender_id: 'buyer',
      content: 'Hola',
      created_at: summary.last_activity_at,
    },
  ],
  deal: null,
  reviews: [],
};
const ok = (data: unknown) => ({ ok: true, json: async () => data });
beforeEach(() => {
  resetRuntimeConfigForTests();
  fetcher.mockReset().mockResolvedValueOnce(ok({ apiBase: 'http://localhost:8080' }));
  vi.stubGlobal('fetch', fetcher);
});
afterEach(() => {
  onUnauthorized(() => {});
  resetRuntimeConfigForTests();
  vi.unstubAllGlobals();
});
describe('real chat API contract', () => {
  it('filters conversations in the API and reads the exact count', async () => {
    fetcher.mockResolvedValueOnce({
      ...ok([summary]),
      headers: new Headers({ 'X-Total-Count': '43' }),
    });
    const page = await chatService.conversationsPage(30, 30, undefined, {
      listing_id: 'listing',
      unread: true,
    });
    expect(page.total).toBe(43);
    expect(new URL(fetcher.mock.calls[1]![0]).searchParams.get('listing_id')).toBe('listing');
    expect(new URL(fetcher.mock.calls[1]![0]).searchParams.get('unread')).toBe('true');
  });
  it('requests incremental messages, maps client identity and omits messages in metadata refreshes', async () => {
    fetcher
      .mockResolvedValueOnce(ok([{ ...detail.messages[0], client_id: 'client' }]))
      .mockResolvedValueOnce(ok({ ...detail, messages: [] }))
      .mockResolvedValueOnce(ok(detail));
    const messages = await chatService.messages('chat/id', 'message/id');
    expect(fetcher.mock.calls[1]![0]).toBe(
      'http://localhost:8080/api/conversations/chat%2Fid/messages?limit=100&after=message%2Fid',
    );
    expect(messages[0]?.clientId).toBe('client');
    await chatService.conversation('chat/id', undefined, false);
    expect(fetcher.mock.calls[2]![0]).toContain('?include_messages=false');
    await chatService.send('chat/id', 'hello', undefined, 'client');
    expect(JSON.parse(fetcher.mock.calls[3]![1].body)).toEqual({
      content: 'hello',
      clientId: 'client',
    });
  });

  it('maps only available summary data and resolves the other participant for buyer and seller', async () => {
    fetcher.mockResolvedValueOnce(ok([summary]));
    const rows = await chatService.conversations(30, 60);
    expect(fetcher.mock.calls[1]![0]).toBe(
      'http://localhost:8080/api/conversations?limit=30&offset=60',
    );
    expect(rows[0]).toMatchObject({
      listingId: 'listing',
      lastActivityAt: summary.last_activity_at,
    });
    expect(participantName(rows[0]!, 'buyer')).toBe('Ana');
    expect(participantName(rows[0]!, 'seller')).toBe('Bruno');
    expect(rows[0]).not.toHaveProperty('unread');
  });
  it('maps full detail and message response, includes cookies and mutation header, and forwards cancellation', async () => {
    fetcher.mockResolvedValue(ok(detail));
    const controller = new AbortController();
    const row = await chatService.conversation('chat/id', controller.signal);
    expect(row.messages[0]).toEqual({
      id: 'message',
      conversationId: 'chat',
      senderId: 'buyer',
      content: 'Hola',
      createdAt: summary.last_activity_at,
    });
    expect(fetcher.mock.calls[1]![0]).toBe('http://localhost:8080/api/conversations/chat%2Fid');
    const sent = await chatService.send('chat/id', 'Hola', controller.signal);
    expect('sellerId' in sent && sent.sellerId).toBe('seller');
    const [url, init] = fetcher.mock.calls[2]!;
    expect(url).toBe('http://localhost:8080/api/conversations/chat%2Fid/messages?return=message');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ content: 'Hola' });
    expect(init.credentials).toBe('include');
    expect(init.signal.aborted).toBe(false);
    controller.abort();
    expect(init.signal.aborted).toBe(true);
    expect(new Headers(init.headers).get('X-UPCX-Client')).toBe('web');
  });
  it.each([401, 403, 404])(
    'preserves status %s and expires the session only for 401',
    async (status) => {
      const unauthorized = vi.fn();
      onUnauthorized(unauthorized);
      fetcher.mockResolvedValueOnce({
        ok: false,
        status,
        json: async () => ({ message: 'Rejected' }),
      });
      await expect(chatService.conversation('chat')).rejects.toEqual(
        new ApiError('Rejected', status),
      );
      expect(unauthorized).toHaveBeenCalledTimes(status === 401 ? 1 : 0);
    },
  );
  it('marks a conversation as read with a POST to its read path', async () => {
    fetcher.mockResolvedValueOnce({ ok: true, json: async () => ({ message: 'read' }) });
    await chatService.markRead('chat');
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toMatch(/\/api\/conversations\/chat\/read$/);
    expect(init.method).toBe('POST');
  });
  it('stops offering a validator once told its messages were not read', async () => {
    const answered = (etag: string) => ({
      ok: true,
      status: 200,
      headers: new Headers({ ETag: etag }),
      json: async () => detail,
    });
    fetcher.mockResolvedValueOnce(answered('"v1"')).mockResolvedValueOnce(answered('"v2"'));
    fetcher.mockResolvedValueOnce(answered('"v3"'));
    await chatService.conversation('chat', undefined, false);
    await chatService.conversation('chat', undefined, false);
    expect(fetcher.mock.calls.at(-1)![1].headers.get('If-None-Match')).toBe('"v1"');
    chatService.forgetValidator('chat');
    await chatService.conversation('chat', undefined, false);
    expect(fetcher.mock.calls.at(-1)![1].headers.get('If-None-Match')).toBeNull();
  });

  it('sends a reply with its message and a voice note as a form with its length', async () => {
    fetcher.mockResolvedValueOnce(
      ok({ ...detail.messages[0], id: 'answer', reply_to_id: 'message' }),
    );
    const answer = await chatService.send('chat', 'Sí', undefined, 'key-1', 'message');
    expect(JSON.parse(fetcher.mock.calls[1]![1].body)).toEqual({
      content: 'Sí',
      clientId: 'key-1',
      replyTo: 'message',
    });
    expect(answer).toMatchObject({ id: 'answer', replyToId: 'message' });

    fetcher.mockResolvedValueOnce(
      ok({
        ...detail.messages[0],
        id: 'voice',
        content: '',
        voice_note_id: 'v',
        voice_duration_ms: 4200,
      }),
    );
    const voice = await chatService.attach(
      'chat',
      'voice-notes',
      new Blob(['webm'], { type: 'audio/webm;codecs=opus' }),
      { durationMs: '4200', clientId: 'key-2' },
    );
    const [url, init] = fetcher.mock.calls[2]!;
    expect(url).toMatch(/\/api\/conversations\/chat\/voice-notes$/);
    expect(init.method).toBe('POST');
    const form = init.body as FormData;
    expect(form.get('durationMs')).toBe('4200');
    expect(form.get('clientId')).toBe('key-2');
    expect((form.get('file') as File).name).toBe('nota.webm');
    expect(voice).toMatchObject({ id: 'voice', hasVoice: true, voiceDurationMs: 4200 });
  });
});
