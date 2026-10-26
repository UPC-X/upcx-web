import { acceptLanguage } from '@/i18n';

interface RuntimeConfig {
  apiBase: string;
}

let runtimeConfigPromise: Promise<RuntimeConfig> | undefined;

async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  runtimeConfigPromise ??= fetch('/config.json')
    .then(async (response) => {
      if (!response.ok) throw new Error('No se pudo cargar la configuración de la aplicación.');
      const config = (await response.json()) as Partial<RuntimeConfig>;
      return { apiBase: config.apiBase?.replace(/\/$/, '') ?? '' };
    })
    .catch((error: unknown) => {
      runtimeConfigPromise = undefined;
      throw error;
    });

  return runtimeConfigPromise;
}

let unauthorizedHandler: (() => void) | undefined;
export function onUnauthorized(handler: () => void) {
  unauthorizedHandler = handler;
}
export async function getApiBase() {
  return (await loadRuntimeConfig()).apiBase;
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

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const { apiBase } = await loadRuntimeConfig();
  const headers = new Headers(init.headers);
  headers.set('X-UPCX-Client', 'web');
  headers.set('Accept-Language', acceptLanguage());

  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${apiBase}/api${path}`, {
    ...init,
    credentials: init.credentials ?? 'include',
    headers,
  });

  if (!response.ok) {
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
  return (await request(path, init)).json().catch(() => undefined) as Promise<T>;
}

/** Like apiRequest, plus the X-Total-Count header that list endpoints send. */
export async function apiRequestPage<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; total: number | null }> {
  const response = await request(path, init);
  const data = (await response.json().catch(() => undefined)) as T;
  const header = response.headers?.get('X-Total-Count');
  const total = header == null ? Number.NaN : Number(header);
  return { data, total: Number.isFinite(total) ? total : null };
}
export async function apiImageRequest(path: string, signal?: AbortSignal): Promise<Blob> {
  const response = await request(path, { signal, cache: 'no-store' });
  const blob = await response.blob();
  if (blob.type !== 'image/png' && blob.type !== 'image/jpeg')
    throw new ApiError('Invalid image', 400);
  return blob;
}
export function resetRuntimeConfigForTests() {
  runtimeConfigPromise = undefined;
}
