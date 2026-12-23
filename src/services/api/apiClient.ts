/**
 * Secure API Client for LARACELL Backend (/api/v1)
 * - Uses HttpOnly session cookies (credentials: 'include').
 * - Holds the CSRF token strictly in JavaScript memory (NEVER in localStorage/sessionStorage).
 * - Never stores authentication credentials, balances, roles, or API keys in browser storage.
 */

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  inMemoryCsrfToken = token;
}

export function getCsrfToken(): string | null {
  return inMemoryCsrfToken;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly requiresCaptcha?: boolean;
  public readonly mfaRequired?: boolean;

  constructor(message: string, status: number, extra?: { code?: string; requiresCaptcha?: boolean; mfaRequired?: boolean }) {
    super(message);
    this.status = status;
    this.code = extra?.code;
    this.requiresCaptcha = extra?.requiresCaptcha;
    this.mfaRequired = extra?.mfaRequired;
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  const method = options.method || 'GET';
  const isMutation = method !== 'GET';

  if (isMutation && !inMemoryCsrfToken && !path.startsWith('/auth/login') && !path.startsWith('/auth/register') && !path.startsWith('/auth/bootstrap-admin') && !path.startsWith('/auth/forgot-password') && !path.startsWith('/auth/reset-password') && !path.startsWith('/auth/verify-email')) {
    try {
      const refresh = await fetch('/api/v1/auth/csrf-refresh', {
        method: 'POST',
        credentials: 'include',
      });
      if (refresh.ok) {
        const data = await refresh.json();
        if (data.csrfToken) inMemoryCsrfToken = data.csrfToken;
      }
    } catch {
      // Proceed and let backend respond cleanly
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (isMutation && inMemoryCsrfToken) {
    headers['X-CSRF-Token'] = inMemoryCsrfToken;
  }

  const res = await fetch(`/api/v1${path}`, {
    method,
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : {};

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      {
        code: data?.code,
        requiresCaptcha: Boolean(data?.requiresCaptcha),
        mfaRequired: Boolean(data?.mfaRequired),
      }
    );
  }

  return data as T;
}

export function createIdempotencyKey(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`;
}
