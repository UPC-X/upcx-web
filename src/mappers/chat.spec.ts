import { describe, expect, it } from 'vitest';
import { mapMessage } from './chat';

const row = {
  id: 'm1',
  conversation_id: 'c1',
  sender_id: 's1',
  content: 'Hola',
  created_at: '2026-11-16T15:00:00Z',
};

describe('mapMessage', () => {
  it('keeps a plain message free of photo and reply marks', () => {
    expect(mapMessage({ ...row, client_id: null, image_id: null, reply_to_id: null })).toEqual({
      id: 'm1',
      conversationId: 'c1',
      senderId: 's1',
      content: 'Hola',
      createdAt: '2026-11-16T15:00:00Z',
    });
  });

  it('marks a photo without exposing its image id, and names the answered message', () => {
    const message = mapMessage({ ...row, content: '', image_id: 'img-1', reply_to_id: 'm0' });
    expect(message.hasPhoto).toBe(true);
    expect(message.replyToId).toBe('m0');
    expect(JSON.stringify(message)).not.toContain('img-1');
  });

  it('marks a voice note with its length and without its storage id', () => {
    const message = mapMessage({
      ...row,
      content: '',
      voice_note_id: 'voice-1',
      voice_duration_ms: 4200,
    });
    expect(message).toMatchObject({ hasVoice: true, voiceDurationMs: 4200 });
    expect(message.hasPhoto).toBeUndefined();
    expect(JSON.stringify(message)).not.toContain('voice-1');
  });
});
