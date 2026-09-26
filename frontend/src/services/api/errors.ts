/**
 * Normalized API error categories (ARCH-002 §12). Components branch on
 * `kind`, never on raw HTTP details, and show `userMessage()` text —
 * which never includes stack traces, internals, or tokens.
 */
export type ApiErrorKind =
  | "validation"
  | "authentication"
  | "authorization"
  | "not_found"
  | "conflict"
  | "rate_limit"
  | "server"
  | "network"
  | "timeout";

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly status: number | null,
    readonly code: string | null = null,
    readonly details: Record<string, unknown> | null = null,
    readonly requestId: string | null = null
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 400 || status === 422) return "validation";
  if (status === 401) return "authentication";
  if (status === 403) return "authorization";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limit";
  return "server";
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: Record<string, unknown>; request_id?: string; requestId?: string };
}

export function errorFromResponse(status: number, body: unknown): ApiError {
  const err = (body as ErrorBody | null)?.error;
  const kind = kindForStatus(status);
  // Server messages for 4xx are written for users (validation hints,
  // conflict explanations). 5xx messages are replaced wholesale.
  const message = kind === "server" ? "Something went wrong on our side." : err?.message ?? "The request could not be completed.";
  return new ApiError(kind, message, status, err?.code ?? null, err?.details ?? null, err?.request_id ?? err?.requestId ?? null);
}

const FALLBACK: Record<ApiErrorKind, string> = {
  validation: "Some of the information needs another look.",
  authentication: "Your session has ended. Please sign in again.",
  authorization: "You don't have access to this.",
  not_found: "We couldn't find that. It may have been removed.",
  conflict: "This changed somewhere else. Reload to see the latest version.",
  rate_limit: "Too many attempts. Please wait a moment and try again.",
  server: "Something went wrong on our side. Please try again.",
  network: "You appear to be offline. Check your connection and try again.",
  timeout: "The server took too long to respond. Please try again.",
};

export function userMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === "validation" || error.kind === "conflict" || error.kind === "not_found") {
      return error.message || FALLBACK[error.kind];
    }
    return FALLBACK[error.kind];
  }
  return FALLBACK.server;
}
