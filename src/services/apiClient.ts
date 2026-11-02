import { acceptLanguage } from '@/i18n';

interface RuntimeConfig {
  apiBase: string;
}

let runtimeConfigPromise: Promise<RuntimeConfig> | undefined;

async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  runtimeConfigPromise ??= withDeadline(
    async (signal) => {
      const response = await fetch('/config.json', { signal });
      if (!response.ok) throw new Error('No se pudo cargar la configuración de la aplicación.');
      const config = (await response.json()) as Partial<RuntimeConfig>;
      return { apiBase: config.apiBase?.replace(/\/$/, '') ?? '' };
    },
    undefined,
    10_000,
  ).catch((error: unknown) => {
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
  return withDeadline(
    async (signal) => readJson<T>(await request(path, { ...init, signal })),
    init.signal,
  );
}

/** Like apiRequest, plus the X-Total-Count header that list endpoints send. */
export async function apiRequestPage<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; total: number | null }> {
  return withDeadline(async (signal) => {
    const response = await request(path, { ...init, signal });
    const data = await readJson<T>(response);
    const header = response.headers?.get('X-Total-Count');
    const total = header == null ? Number.NaN : Number(header);
    return { data, total: Number.isFinite(total) ? total : null };
  }, init.signal);
}
export async function apiImageRequest(path: string, signal?: AbortSignal): Promise<Blob> {
  return withDeadline(async (combined) => {
    const response = await request(path, { signal: combined, cache: 'no-store' });
    const blob = await response.blob();
    if (blob.type !== 'image/png' && blob.type !== 'image/jpeg')
      throw new ApiError('Invalid image', 400);
    return blob;
  }, signal);
}
export function resetRuntimeConfigForTests() {
  runtimeConfigPromise = undefined;
}
