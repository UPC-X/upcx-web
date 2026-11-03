import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chunkLoaded, reloadOnceForStaleChunk } from './staleChunk';

const stale = () =>
  new TypeError('Failed to fetch dynamically imported module: /assets/ChatsView-old.js');
let reload: ReturnType<typeof vi.fn<(url: string) => void>>;
beforeEach(() => {
  sessionStorage.clear();
  reload = vi.fn<(url: string) => void>();
});
afterEach(() => vi.restoreAllMocks());
describe('a tab left behind by a deploy', () => {
  it.each([
    'Failed to fetch dynamically imported module: /assets/a.js',
    'error loading dynamically imported module: /assets/a.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/a.css',
  ])('loads the new version once on "%s"', (message) => {
    expect(reloadOnceForStaleChunk(new Error(message), '/chats', reload)).toBe(true);
    expect(reload).toHaveBeenCalledWith('/chats');
  });
  it('does not reload again when the chunk is really missing', () => {
    reloadOnceForStaleChunk(stale(), '/chats', reload);
    expect(reloadOnceForStaleChunk(stale(), '/chats', reload)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
  it('can reload for a later deploy once a navigation worked', () => {
    reloadOnceForStaleChunk(stale(), '/chats', reload);
    chunkLoaded();
    expect(reloadOnceForStaleChunk(stale(), '/chats', reload)).toBe(true);
  });
  it('ignores any other failure of a navigation', () => {
    expect(reloadOnceForStaleChunk(new Error('Boom'), '/chats', reload)).toBe(false);
    expect(reloadOnceForStaleChunk('dynamically imported module', '/chats', reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
  it('stays on the page without a connection', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(reloadOnceForStaleChunk(stale(), '/chats', reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
  it('does not risk an endless reload when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    expect(reloadOnceForStaleChunk(stale(), '/chats', reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
