import { Request, Response } from "express";
import { config } from "../config";

/**
 * Refresh-token cookie for the first-party web client (ARCH-007 §56,
 * §94; ARCH-002 §32). The browser app never sees the refresh token: it
 * lives in an HttpOnly cookie that JavaScript cannot read, scoped to the
 * auth routes only, so a reload can silently restore the session.
 *
 * CSRF: the cookie is SameSite=Strict (never sent on cross-site
 * requests) AND is only honoured on requests that carry the
 * X-CareerOS-Client header, which a cross-site form cannot set without
 * a CORS preflight the API never grants.
 *
 * Other API clients are unaffected: without the header they keep
 * receiving and sending the refresh token in the JSON body.
 */
export const REFRESH_COOKIE = "careeros_rt";
/**
 * Companion flag, readable by JS, carrying no secret: it only tells the
 * web app a session *might* be restorable, so anonymous page loads don't
 * fire (and rate-limit) pointless refresh calls.
 */
export const SESSION_HINT_COOKIE = "careeros_session";
export const WEB_CLIENT_HEADER = "x-careeros-client";
const COOKIE_PATH = "/api/v1/auth";

export function isWebClient(req: Request): boolean {
  return req.get(WEB_CLIENT_HEADER) === "web";
}

export function readRefreshCookie(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === REFRESH_COOKIE) {
      const value = rest.join("=");
      return value ? decodeURIComponent(value) : undefined;
    }
  }
  return undefined;
}

export function setRefreshCookie(res: Response, token: string, expiresAt: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: "strict",
    path: COOKIE_PATH,
    expires: new Date(expiresAt),
  });
  res.cookie(SESSION_HINT_COOKIE, "1", { secure: config.secureCookies, sameSite: "strict", path: "/", expires: new Date(expiresAt) });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: config.secureCookies, sameSite: "strict", path: COOKIE_PATH });
  res.clearCookie(SESSION_HINT_COOKIE, { secure: config.secureCookies, sameSite: "strict", path: "/" });
}

/** The token response a web client receives: everything except the refresh token itself. */
export function withoutRefreshToken<T extends { refreshToken: string }>(tokens: T): Omit<T, "refreshToken"> {
  const { refreshToken: _omitted, ...rest } = tokens;
  return rest;
}
