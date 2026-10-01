import type { ApplicationStatus, ApplicationPriority, DeadlineType, ActivityType } from "../types/api";

/** Dates render in the viewer's own locale and timezone (SRS-005 §31). */
const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const relFmt = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return dateFmt.format(new Date(iso));
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return dateTimeFmt.format(new Date(iso));
}

export function relativeTime(iso: string, now: Date = new Date()): string {
  const diffMs = new Date(iso).getTime() - now.getTime();
  const abs = Math.abs(diffMs);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (abs < hour) return relFmt.format(Math.round(diffMs / minute), "minute");
  if (abs < day) return relFmt.format(Math.round(diffMs / hour), "hour");
  if (abs < 30 * day) return relFmt.format(Math.round(diffMs / day), "day");
  return relFmt.format(Math.round(diffMs / (30 * day)), "month");
}

export function percent(value: number | null): string {
  return value === null ? "—" : `${value}%`;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function humanize(value: string): string {
  const lower = value.replace(/_/g, " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export const STATUS_ORDER: ApplicationStatus[] = [
  "PLANNED",
  "DRAFT",
  "APPLIED",
  "SCREENING",
  "INTERVIEWING",
  "OFFER",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
  "ARCHIVED",
];

/** Pipeline vocabulary shown to people (the API keeps its stable status codes). */
export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  PLANNED: "Saved",
  DRAFT: "Preparing",
  APPLIED: "Applied",
  SCREENING: "Assessment",
  INTERVIEWING: "Interview",
  OFFER: "Offer",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  ARCHIVED: "Archived",
};

/** Colour carries meaning, never decoration: signal = momentum, flare = ended badly, mute = inactive. */
export const STATUS_COLOR: Record<ApplicationStatus, string> = {
  PLANNED: "var(--mute)",
  DRAFT: "var(--mute)",
  APPLIED: "var(--orbit)",
  SCREENING: "var(--orbit)",
  INTERVIEWING: "var(--signal)",
  OFFER: "var(--signal)",
  ACCEPTED: "var(--ok)",
  REJECTED: "var(--flare)",
  WITHDRAWN: "var(--paper-2)",
  ARCHIVED: "#5a5d68",
};

export const PRIORITY_LABEL: Record<ApplicationPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const DEADLINE_LABEL: Record<DeadlineType, string> = {
  SUBMISSION: "Submission",
  ASSESSMENT: "Assessment",
  INTERVIEW: "Interview",
  OFFER_RESPONSE: "Offer response",
  RESPONSE: "Response",
  FOLLOW_UP: "Follow-up",
  OTHER: "Other",
};

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  APPLICATION_SUBMITTED: "Application submitted",
  RECRUITER_CONTACTED: "Recruiter contacted",
  RECRUITER_RESPONSE: "Recruiter responded",
  PHONE_SCREEN: "Phone screen",
  TECHNICAL_ASSESSMENT: "Technical assessment",
  BEHAVIORAL_ASSESSMENT: "Behavioral assessment",
  INTERVIEW_SCHEDULED: "Interview scheduled",
  INTERVIEW_COMPLETED: "Interview completed",
  FOLLOW_UP_SENT: "Follow-up sent",
  OFFER_RECEIVED: "Offer received",
  OFFER_ACCEPTED: "Offer accepted",
  OFFER_DECLINED: "Offer declined",
  REJECTION_RECEIVED: "Rejection received",
  WITHDRAWAL: "Withdrew",
  OTHER: "Other",
};
