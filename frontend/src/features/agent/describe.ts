import type { ActivityEntry, ApplicationStatus } from "../../types/api";
import { STATUS_LABEL } from "../../utils/format";

export type ActivityKind = "application" | "security";

export interface DescribedActivity {
  kind: ActivityKind;
  text: string;
  /** In-app link to the thing the event is about, when it still makes sense to open it. */
  href: string | null;
  /** Worth drawing attention to (failed sign-ins, token reuse). */
  alert: boolean;
}

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);

/**
 * Turns an audit event into a sentence. Metadata only ever holds ids,
 * statuses and field names (backend audit policy), so nothing here can
 * leak note text or contact details.
 */
export function describeActivity(e: ActivityEntry): DescribedActivity {
  const appId = str(e.metadata.applicationId);
  const appHref = appId ? `/app/applications/${appId}` : null;
  switch (e.eventType) {
    case "APPLICATION_CREATED":
      return { kind: "application", text: `Started tracking an application as ${STATUS_LABEL[(str(e.metadata.status) ?? "PLANNED") as ApplicationStatus]}`, href: appHref, alert: false };
    case "APPLICATION_UPDATED": {
      const fields = Array.isArray(e.metadata.fields) ? (e.metadata.fields as string[]) : [];
      return { kind: "application", text: `Edited an application${fields.length ? ` (${fields.join(", ")})` : ""}`, href: appHref, alert: false };
    }
    case "APPLICATION_STATUS_CHANGED": {
      const from = str(e.metadata.fromStatus) as ApplicationStatus | null;
      const to = str(e.metadata.toStatus) as ApplicationStatus | null;
      return { kind: "application", text: `Moved an application${from ? ` from ${STATUS_LABEL[from]}` : ""}${to ? ` to ${STATUS_LABEL[to]}` : ""}`, href: appHref, alert: false };
    }
    case "APPLICATION_DELETED":
      return { kind: "application", text: "Deleted an application", href: null, alert: false };
    case "APPLICATION_ACTIVITY_ADDED":
      return { kind: "application", text: "Logged an application activity", href: appHref, alert: false };
    case "APPLICATION_DEADLINE_ADDED":
      return { kind: "application", text: "Added a deadline", href: appHref, alert: false };
    case "APPLICATION_DEADLINE_UPDATED":
      return { kind: "application", text: e.metadata.completed ? "Completed a deadline" : "Updated a deadline", href: appHref, alert: false };
    case "AUTH_REGISTER":
      return { kind: "security", text: "Created your account", href: null, alert: false };
    case "AUTH_LOGIN_SUCCESS":
      return { kind: "security", text: "Signed in", href: null, alert: false };
    case "AUTH_LOGIN_FAILURE":
      return { kind: "security", text: "A sign-in attempt failed", href: null, alert: true };
    case "AUTH_LOGOUT":
      return { kind: "security", text: "Signed out", href: null, alert: false };
    case "AUTH_EMAIL_VERIFIED":
      return { kind: "security", text: "Verified your email", href: null, alert: false };
    case "AUTH_PASSWORD_CHANGED":
      return { kind: "security", text: "Changed your password", href: null, alert: false };
    case "AUTH_PASSWORD_RESET_REQUESTED":
      return { kind: "security", text: "Requested a password reset", href: null, alert: false };
    case "AUTH_PASSWORD_RESET_CONFIRMED":
      return { kind: "security", text: "Reset your password", href: null, alert: false };
    case "AUTH_REFRESH_TOKEN_REUSE_DETECTED":
      return { kind: "security", text: "Blocked reuse of an old session token — all sessions were signed out", href: null, alert: true };
    default:
      return { kind: "security", text: e.eventType.toLowerCase().replace(/_/g, " "), href: null, alert: false };
  }
}

/** Session refreshes happen silently every few minutes; listing them would bury everything else. */
export const HIDDEN_EVENTS = new Set(["AUTH_TOKEN_REFRESHED"]);
