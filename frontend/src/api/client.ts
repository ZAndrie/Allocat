/**
 * Lightweight HTTP client for the Allocat Laravel headless API (/api/v1/*).
 *
 * Resolution rules:
 * - If VITE_API_URL is set (e.g. https://api.allocat.ph or http://127.0.0.1:8000),
 *   requests target `${VITE_API_URL}/api/v1/...`.
 * - In Vite local dev (`import.meta.env.DEV`) with no VITE_API_URL, requests use
 *   the relative `/api/v1/...` path proxied to http://127.0.0.1:8000.
 * - In static production builds without VITE_API_URL configured yet, `isApiConfigured()`
 *   returns false so the app runs cleanly in offline-first local mode.
 */

export class ApiHttpError extends Error {
  readonly status: number;
  readonly errors: Record<string, string[]>;

  constructor(status: number, message: string, errors: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    this.errors = errors;
  }
}

export class ApiNetworkError extends Error {
  constructor(message = 'Backend server is unreachable.') {
    super(message);
    this.name = 'ApiNetworkError';
  }
}

const rawBase = (import.meta.env.VITE_API_URL ?? '').trim();
const isSameOriginMode = rawBase === '/' || rawBase.toLowerCase() === 'same-origin';
const configuredBase = isSameOriginMode ? '' : rawBase.replace(/\/+$/, '');

export function isApiConfigured(): boolean {
  return isSameOriginMode || configuredBase.length > 0 || import.meta.env.DEV;
}

export function buildApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return configuredBase ? `${configuredBase}/api/v1${normalized}` : `/api/v1${normalized}`;
}

let lastWarmUpAt = 0;
const WARM_UP_COOLDOWN_MS = 60_000;

/**
 * Silently pings GET /api/v1/health?warm=1 in the background (at most once per minute)
 * so Azure Container Apps and Neon PostgreSQL wake up while the user is still typing
 * their credentials on /login or /register. Never throws or blocks rendering.
 */
export function warmUpApi(): void {
  if (!isApiConfigured()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const now = Date.now();
  if (now - lastWarmUpAt < WARM_UP_COOLDOWN_MS) return;
  lastWarmUpAt = now;

  void fetch(buildApiUrl('/health?warm=1'), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  }).catch(() => {
    // Allow retry sooner if the device was momentarily offline
    lastWarmUpAt = 0;
  });
}

function extractErrorMessage(payload: unknown, fallback: string): {
  message: string;
  errors: Record<string, string[]>;
} {
  if (payload && typeof payload === 'object') {
    const data = payload as { message?: unknown; errors?: Record<string, string[]> };
    const errors = data.errors && typeof data.errors === 'object' ? data.errors : {};
    const firstFieldError = Object.values(errors)
      .flat()
      .find((entry): entry is string => typeof entry === 'string' && entry.length > 0);

    if (firstFieldError) {
      return { message: firstFieldError, errors };
    }
    if (typeof data.message === 'string' && data.message.trim().length > 0) {
      return { message: data.message, errors };
    }
  }
  return { message: fallback, errors: {} };
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: Record<string, unknown>;
    token?: string | null;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  if (!isApiConfigured()) {
    throw new ApiNetworkError('API URL is not configured.');
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const timeoutMs = options.timeoutMs ?? 25_000;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? globalThis.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetch(buildApiUrl(path), {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller?.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiNetworkError('Request timed out. Please check your connection and try again.');
    }
    throw new ApiNetworkError();
  } finally {
    if (timer !== null) {
      globalThis.clearTimeout(timer);
    }
  }

  // If a reverse proxy or static host returns HTML (e.g. SPA fallback or 502 page),
  // treat the API backend as unreachable rather than throwing a JSON parse error.
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiNetworkError('Unexpected non-JSON response from API.');
  }

  const payload: unknown = await response.json();

  if (!response.ok) {
    if (response.status >= 502 && response.status <= 504) {
      throw new ApiNetworkError('API server unavailable.');
    }
    const { message, errors } = extractErrorMessage(
      payload,
      `Request failed with status ${response.status}.`
    );
    throw new ApiHttpError(response.status, message, errors);
  }

  return payload as T;
}
