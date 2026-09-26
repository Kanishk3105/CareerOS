import { api } from "../../services/api/client";
import type { AccessGrant, Envelope, Session } from "../../types/api";

const base = "/api/v1/auth";

export const authApi = {
  register: (input: { fullName: string; email: string; password: string }) =>
    api.post<Envelope<unknown>>(`${base}/register`, input, { auth: false }),
  login: (input: { email: string; password: string }) =>
    api.post<Envelope<AccessGrant>>(`${base}/login`, input, { auth: false }).then((r) => r.data),
  /** The server revokes the refresh cookie's token family and clears the cookie. */
  logout: () => api.post<void>(`${base}/logout`, {}),
  session: () => api.get<Envelope<Session>>(`${base}/session`).then((r) => r.data),
  verifyEmail: (token: string) => api.post<void>(`${base}/verify-email`, { token }, { auth: false }),
  resendVerification: () => api.post<unknown>(`${base}/verify-email/resend`),
  requestPasswordReset: (email: string) => api.post<unknown>(`${base}/password-reset/request`, { email }, { auth: false }),
  confirmPasswordReset: (token: string, newPassword: string) =>
    api.post<void>(`${base}/password-reset/confirm`, { token, newPassword }, { auth: false }),
};

/** Mirrors the backend policy (SRS-001) so users see requirements before submitting. The server stays authoritative. */
export const PASSWORD_RULES: Array<{ label: string; test: (pw: string) => boolean }> = [
  { label: "12+ characters", test: (pw) => pw.length >= 12 },
  { label: "Uppercase letter", test: (pw) => /[A-Z]/.test(pw) },
  { label: "Lowercase letter", test: (pw) => /[a-z]/.test(pw) },
  { label: "Number", test: (pw) => /[0-9]/.test(pw) },
  { label: "Special character", test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];
