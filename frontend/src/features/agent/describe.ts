import type { ActivityEntry, ApplicationStatus } from "../../types/api";
import { STATUS_LABEL } from "../../utils/format";

export type ActivityKind = "application" | "security" | "career" | "agent";

const AGENT_NAME: Record<string, string> = {
  RESUME: "Resume agent",
  PROFILE: "Profile agent",
  JOB_DISCOVERY: "Job discovery agent",
  MATCHING: "Matching agent",
  SKILL_GAP: "Skill gap agent",
  CAREER_STRATEGY: "Career strategy agent",
  APPLICATION: "Application agent",
};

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
    case "EASY_APPLY_SUBMITTED":
      return { kind: "application", text: `Applied with Easy Apply (${e.metadata.answered ?? 0} answers sent)`, href: appHref, alert: false };
    case "RESUME_UPLOADED":
      return { kind: "career", text: `Uploaded a resume (${String(e.metadata.fileType ?? "").toLowerCase() || "file"})`, href: e.metadata.resumeId ? `/app/profile/resume/${String(e.metadata.resumeId)}` : null, alert: false };
    case "RESUME_APPLIED_TO_PROFILE":
      return { kind: "career", text: "Saved reviewed resume data to your profile", href: "/app/profile", alert: false };
    case "RESUME_UPDATED":
      return { kind: "career", text: "Updated a resume", href: "/app/profile#resume", alert: false };
    case "RESUME_DELETED":
      return { kind: "career", text: "Deleted a resume and its file", href: null, alert: false };
    case "APPLICATION_ANSWER_SAVED":
      return { kind: "career", text: `Saved an application answer${e.metadata.sensitive ? " (sensitive)" : ""}`, href: "/app/memory#answers", alert: false };
    case "APPLICATION_ANSWER_DELETED":
      return { kind: "career", text: "Forgot a saved application answer", href: "/app/memory#answers", alert: false };
    case "AGENT_RUN": {
      const name = AGENT_NAME[str(e.metadata.agent) ?? ""] ?? "An agent";
      const status = str(e.metadata.status);
      const how = e.metadata.trigger === "AUTO" ? "ran automatically" : "ran";
      return { kind: "agent", text: status === "FAILED" ? `${name} failed` : status === "NEEDS_APPROVAL" ? `${name} ${how} — waiting for your approval` : `${name} ${how}`, href: "/app/agent", alert: status === "FAILED" };
    }
    case "AGENT_PROPOSAL_APPROVED":
      return { kind: "agent", text: "You approved an agent proposal", href: appHref ?? "/app/agent", alert: false };
    case "AGENT_PROPOSAL_REJECTED":
      return { kind: "agent", text: "You declined an agent proposal", href: "/app/agent", alert: false };
    case "INTERVIEW_PREP_CREATED":
      return { kind: "career", text: "Started preparing for an interview", href: e.metadata.prepId ? `/app/interviews/${String(e.metadata.prepId)}` : null, alert: false };
    case "INTERVIEW_PREP_UPDATED":
      return { kind: "career", text: "Updated an interview preparation", href: e.metadata.prepId ? `/app/interviews/${String(e.metadata.prepId)}` : null, alert: false };
    case "INTERVIEW_PREP_DELETED":
      return { kind: "career", text: "Deleted an interview preparation and its answers", href: null, alert: false };
    case "INTERVIEW_MOCK_COMPLETED":
      return { kind: "career", text: `Completed a mock interview (${e.metadata.answered ?? 0} of ${e.metadata.questions ?? 0} answered)`, href: e.metadata.prepId ? `/app/interviews/${String(e.metadata.prepId)}` : null, alert: false };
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
