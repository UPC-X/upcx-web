import { ref } from 'vue';
import { acceptLanguage } from '@/i18n';

interface RuntimeConfig {
  apiBase: string;
  mediaBase?: string;
}

let runtimeConfigPromise: Promise<RuntimeConfig> | undefined;

async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  runtimeConfigPromise ??= readWithRetry(async (signal) => {
    const response = await fetch('/config.json', { signal });
    if (!response.ok)
      throw new ApiError('No se pudo cargar la configuración de la aplicación.', response.status);
    const config = (await response.json()) as Partial<RuntimeConfig>;
    return {
      apiBase: config.apiBase?.replace(/\/$/, '') ?? '',
      mediaBase: config.mediaBase?.replace(/\/$/, ''),
    };
  }).catch((error: unknown) => {
    runtimeConfigPromise = undefined;
    throw error;
  });

  return runtimeConfigPromise;
}

let unauthorizedHandler: (() => void) | undefined;
export function onUnauthorized(handler: () => void) {
  unauthorizedHandler = handler;
}
let termsRequiredHandler: (() => void) | undefined;
/** Runs when the API refuses an action because the student has not accepted the current terms. */
export function onTermsRequired(handler: () => void) {
  termsRequiredHandler = handler;
}
export async function getApiBase() {
  return (await loadRuntimeConfig()).apiBase;
}

export async function getMediaBase() {
  return (await loadRuntimeConfig()).mediaBase;
}

export const serverWaking = ref(false);
const READ_BUDGET = 150_000;
let lastResponseAt = 0;
let waking: Promise<void> | undefined;
const slowReads = new Set<symbol>();

function cancelled(signal?: AbortSignal | null) {
  signal?.throwIfAborted();
}
function waitFor<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise;
  return new Promise<T>((resolve, reject) => {
    cancelled(signal);
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', abort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', abort);
        reject(error);
      },
    );
  });
}
function pause(milliseconds: number, signal?: AbortSignal | null) {
  return new Promise<void>((resolve, reject) => {
    cancelled(signal);
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, milliseconds);
    function abort() {
      clearTimeout(timer);
      reject(signal?.reason);
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
}
function transient(error: unknown) {
  return (
    error instanceof TypeError ||
    (error instanceof ApiError &&
      (error.status === 0 || [502, 503, 504].includes(error.status)) &&
      error.code !== 'response.invalid')
  );
}
/** Only reads are replayed. A mutation with an ambiguous result is never sent twice. */
async function readWithRetry<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal | null,
) {
  const deadline = Date.now() + READ_BUDGET;
  const reading = Symbol();
  const notice = setTimeout(() => {
    slowReads.add(reading);
    serverWaking.value = true;
  }, 4000);
  try {
    for (;;) {
      cancelled(signal);
      try {
        return await withDeadline(operation, signal, Math.min(30_000, deadline - Date.now()));
      } catch (error) {
        cancelled(signal);
        if (!transient(error) || Date.now() >= deadline) throw error;
        await pause(Math.min(1000, deadline - Date.now()), signal);
      }
    }
  } finally {
    clearTimeout(notice);
    slowReads.delete(reading);
    serverWaking.value = slowReads.size > 0;
  }
}
/** Share the wake-up probe so choosing several photos never starts several probes. */
export async function ensureAwake(signal?: AbortSignal | null) {
  if (Date.now() - lastResponseAt < 10 * 60_000) return;
  waking ??= (async () => {
    const base = await getApiBase();
    await readWithRetry(async (signal) => {
      const response = await fetch(base + '/actuator/health/liveness', {
        signal,
        cache: 'no-store',
      });
      if (!response.ok) throw new ApiError('El servidor se está iniciando.', response.status);
      lastResponseAt = Date.now();
    });
  })().finally(() => {
    waking = undefined;
  });
  await waitFor(waking, signal);
}
export function warmServer() {
  void ensureAwake().catch(() => {});
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Stable key the API sends with each error, such as deal.terms_changed. */
    readonly code?: string,
    readonly retryAfterSeconds?: number,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function withDeadline<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal | null,
  milliseconds = 30_000,
): Promise<T> {
  const controller = new AbortController();
  const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new ApiError(
          'El servidor tardó demasiado en responder. Comprueba el resultado antes de reintentar.',
          0,
          'request.timeout',
        ),
      );
      controller.abort();
    }, milliseconds);
  });
  try {
    // Include both the response headers and its body. A response that stops
    // streaming must release the loading state, without retrying a mutation.
    return await Promise.race([operation(combined), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

async function readJson<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  try {
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(
      'La respuesta del servidor no se pudo confirmar. Comprueba el resultado antes de reintentar.',
      502,
      'response.invalid',
    );
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const { apiBase } = await loadRuntimeConfig();
  const headers = new Headers(init.headers);
  const read = ['GET', 'HEAD'].includes((init.method ?? 'GET').toUpperCase());
  if (!read) headers.set('X-UPCX-Client', 'web');
  headers.set('Accept-Language', acceptLanguage());

  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${apiBase}/api${path}`, {
    ...init,
    credentials: init.credentials ?? 'include',
    headers,
  });

  if (response.status !== 502 && response.status !== 503 && response.status !== 504)
    lastResponseAt = Date.now();
  if (!response.ok && response.status !== 304) {
    const data = await response.json().catch(() => undefined);
    if (response.status === 401 && !path.startsWith('/auth/')) unauthorizedHandler?.();
    const message =
      data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
        ? data.message
        : `No se pudo completar la solicitud (${response.status}).`;
    const code =
      data && typeof data === 'object' && 'code' in data && typeof data.code === 'string'
        ? data.code
        : undefined;
    if (response.status === 403 && code === 'terms.acceptance_required') termsRequiredHandler?.();
    const retryAfter = response.headers?.get('Retry-After');
    const seconds = retryAfter == null ? NaN : Number(retryAfter);
    throw new ApiError(
      message,
      response.status,
      code,
      Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined,
      response.headers?.get('X-Request-Id') ?? undefined,
    );
  }

  return response;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const read = ['GET', 'HEAD'].includes((init.method ?? 'GET').toUpperCase());
  if (!read) await ensureAwake(init.signal);
  const operation = async (signal: AbortSignal) =>
    readJson<T>(await request(path, { ...init, signal }));
  // Staging serves config from the same sleeping process as the API.
  await waitFor(loadRuntimeConfig(), init.signal);
  return read ? readWithRetry(operation, init.signal) : withDeadline(operation, init.signal);
}

/** Like apiRequest, plus the X-Total-Count header that list endpoints send. */
export async function apiRequestPage<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; total: number | null }> {
  await waitFor(loadRuntimeConfig(), init.signal);
  return readWithRetry(async (signal) => {
    const response = await request(path, { ...init, signal });
    const data = await readJson<T>(response);
    const header = response.headers?.get('X-Total-Count');
    const total = header == null ? Number.NaN : Number(header);
    return { data, total: Number.isFinite(total) ? total : null };
  }, init.signal);
}
export async function apiImageRequest(path: string, signal?: AbortSignal): Promise<Blob> {
  await waitFor(loadRuntimeConfig(), signal);
  return readWithRetry(async (combined) => {
    const response = await request(path, { signal: combined, cache: 'no-store' });
    const blob = await response.blob();
    if (blob.type !== 'image/png' && blob.type !== 'image/jpeg')
      throw new ApiError('Invalid image', 400);
    return blob;
  }, signal);
}
const AUDIO_TYPES = ['audio/mp4', 'audio/webm', 'audio/ogg'];
/** The private audio of a voice note, read with the session like a chat photo. */
export async function apiAudioRequest(path: string, signal?: AbortSignal): Promise<Blob> {
  await waitFor(loadRuntimeConfig(), signal);
  return readWithRetry(async (combined) => {
    const response = await request(path, { signal: combined, cache: 'no-store' });
    const blob = await response.blob();
    if (!AUDIO_TYPES.includes(blob.type.split(';')[0]!.trim()))
      throw new ApiError('Invalid audio', 400);
    return blob;
  }, signal);
}
/** A private conditional read; callers own the representation and its validator. */
export async function apiConditionalRequest<T>(path: string, etag?: string, signal?: AbortSignal) {
  await waitFor(loadRuntimeConfig(), signal);
  return readWithRetry(async (combined) => {
    const response = await request(path, {
      signal: combined,
      cache: 'no-store',
      headers: etag ? { 'If-None-Match': etag } : undefined,
    });
    return {
      data: response.status === 304 ? null : await readJson<T>(response),
      etag: response.headers?.get('ETag') ?? undefined,
    };
  }, signal);
}
export function resetRuntimeConfigForTests() {
  runtimeConfigPromise = undefined;
  lastResponseAt = Date.now();
  waking = undefined;
  slowReads.clear();
  serverWaking.value = false;
}
