const STALE_CHUNK =
  /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;
const RELOADED_FOR = 'upcx-reloaded-for';

/**
 * A tab opened before a deploy still points at chunks that no longer exist, and
 * only a new document knows the new ones. Offline, a reload would replace the
 * app with the browser's error page, so the tab stays where it is.
 */
export function reloadOnceForStaleChunk(
  error: unknown,
  target: string,
  reload: (url: string) => void = (url) => window.location.assign(url),
) {
  if (!(error instanceof Error) || !STALE_CHUNK.test(error.message) || !navigator.onLine)
    return false;
  try {
    if (sessionStorage.getItem(RELOADED_FOR) === target) return false;
    sessionStorage.setItem(RELOADED_FOR, target);
  } catch {
    return false; // Without this record a chunk that is really missing would reload forever.
  }
  reload(target);
  return true;
}

export function chunkLoaded() {
  try {
    sessionStorage.removeItem(RELOADED_FOR);
  } catch {
    // Blocked storage never recorded a reload.
  }
}
