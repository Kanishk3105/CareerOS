import type { AccessGrant, Envelope } from "../../types/api";
import { ApiError, errorFromResponse } from "./errors";

/**
 * Credentials (ARCH-002 §32, ARCH-007 §56):
 * - the short-lived access token is held in memory only — never in
 *   localStorage/sessionStorage;
 * - the refresh token never reaches JavaScript at all: the backend keeps
 *   it in an HttpOnly, SameSite=Strict cookie scoped to the auth routes,
 *   honoured only on requests carrying the web-client header.
 * A reload therefore restores the session through the cookie without
 * any credential being readable by page scripts.
 */
let grant: AccessGrant | null = null;
type SessionListener = (event: "signed-in" | "signed-out" | "expired") => void;
const listeners = new Set<SessionListener>();

export const WEB_CLIENT_HEADERS = { "X-CareerOS-Client": "web" } as const;

export const tokenStore = {
  get: (): AccessGrant | null => grant,
  set(next: AccessGrant): void {
    grant = next;
    listeners.forEach((l) => l("signed-in"));
  },
  clear(reason: "signed-out" | "expired" = "signed-out"): void {
    const had = grant !== null;
    grant = null;
    if (had) listeners.forEach((l) => l(reason));
  },
  subscribe(listener: SessionListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  /** Attach the access token and refresh on 401. Defaults to true. */
  auth?: boolean;
  timeoutMs?: number;
  /** Send this file as the raw request body (uploads) instead of JSON. */
  file?: Blob;
  headers?: Record<string, string>;
  /** Return the response body as a Blob (file downloads). */
  blob?: boolean;
}

const DEFAULT_TIMEOUT_MS = 15_000;

let refreshInFlight: Promise<AccessGrant | null> | null = null;

/**
 * Single-flight refresh: concurrent callers share one request. The
 * backend rotates refresh tokens and treats reuse as theft (revoking the
 * whole family), so two parallel refreshes would sign the user out.
 */
function refreshGrant(): Promise<AccessGrant | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...WEB_CLIENT_HEADERS },
        body: "{}",
        credentials: "same-origin",
      });
      if (!res.ok) return null;
      return ((await res.json()) as Envelope<AccessGrant>).data;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

/**
 * On page load: restore a session from the refresh cookie, if there is
 * one. The HttpOnly cookie is invisible to JS, so the server also sets a
 * secret-free `careeros_session` hint; without it, no request is made.
 */
export async function restoreSession(): Promise<boolean> {
  if (typeof document === "undefined" || !/(?:^|;\s*)careeros_session=1/.test(document.cookie)) return false;
  const restored = await refreshGrant();
  if (restored) tokenStore.set(restored);
  return restored !== null;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function send(method: string, url: string, options: RequestOptions): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener("abort", onAbort);

  const headers: Record<string, string> = { Accept: "application/json", ...WEB_CLIENT_HEADERS, ...options.headers };
  if (options.file) headers["Content-Type"] = options.file.type || "application/octet-stream";
  else if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.auth !== false && grant) headers.Authorization = `Bearer ${grant.accessToken}`;

  try {
    return await fetch(url, {
      method,
      headers,
      body: options.file ?? (options.body !== undefined ? JSON.stringify(options.body) : null),
      signal: controller.signal,
      credentials: "same-origin",
    });
  } catch (err) {
    if (options.signal?.aborted) throw err; // caller cancelled — let it propagate as-is
    if (controller.signal.aborted) throw new ApiError("timeout", "Request timed out", null);
    throw new ApiError("network", "Network request failed", null);
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", onAbort);
  }
}

async function parse(res: Response): Promise<unknown> {
  if (res.status === 204) return undefined;
  const text = await res.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const url = buildUrl(path, options.query);
  let res = await send(method, url, options);

  if (res.status === 401 && options.auth !== false && grant) {
    const renewed = await refreshGrant();
    if (renewed) {
      grant = renewed;
      res = await send(method, url, options);
    } else {
      tokenStore.clear("expired");
    }
  }

  if (res.ok && options.blob) return (await res.blob()) as T;
  const body = await parse(res);
  if (!res.ok) {
    const error = errorFromResponse(res.status, body);
    if (error.kind === "authentication" && options.auth !== false) tokenStore.clear("expired");
    throw error;
  }
  return body as T;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>("GET", path, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>("POST", path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>("PATCH", path, { ...options, body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>("DELETE", path, options),
  blob: (path: string, options?: RequestOptions) => request<Blob>("GET", path, { ...options, blob: true }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>("PUT", path, { ...options, body }),
  /** Uploads can be several MB on a slow connection: allow a minute. */
  upload: <T>(path: string, file: File, options?: RequestOptions) =>
    request<T>("POST", path, { timeoutMs: 60_000, ...options, file, headers: { "X-File-Name": encodeURIComponent(file.name), ...options?.headers } }),
};
