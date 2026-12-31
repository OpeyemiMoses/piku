const TOKEN_KEY = 'piku_session_token';

export class ApiError extends Error {
  status: number;
  code?: string;
  field?: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    opts: { status: number; code?: string; field?: string; details?: Record<string, unknown> },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = opts.status;
    this.code = opts.code;
    this.field = opts.field;
    this.details = opts.details;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

const ONLINE_ONLY_PREFIXES = [
  '/api/bazaar',
  '/api/friends',
  '/api/social/',
  '/api/owners/',
  '/api/meetups',
  '/api/world/noticeboard',
  '/api/world/chat',
  '/api/world/live-presence',
  '/api/world/partner-',
  '/api/voice/',
  '/api/vault/box',
  '/api/memories/brain',
  '/api/conversation',
];

export async function apiFetch<T = any>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.onLine === false &&
    ONLINE_ONLY_PREFIXES.some((prefix) => path.startsWith(prefix))
  ) {
    throw new Error('You are currently offline. Reconnect to use multiplayer, Bazaar, chat, or cloud features.');
  }

  const token = options.token !== undefined ? options.token : getStoredToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.message || data.error || `HTTP ${res.status}`, {
      status: res.status,
      code: typeof data.error === 'string' ? data.error : undefined,
      field: typeof data.field === 'string' ? data.field : undefined,
      details: data.details && typeof data.details === 'object' ? data.details : undefined,
    });
  }
  return data as T;
}
