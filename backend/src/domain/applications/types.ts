/**
 * Domain types for the Job Application Manager module (SRS-005).
 *
 * A JobApplication is the aggregate root; its status history,
 * activities, and deadlines are child records that only ever exist in
 * the context of one application (SRS-005 §11.4 "SHALL remain
 * associated with the correct application"). Resume, cover letter,
 * interview, and job-posting content stay owned by their own modules —
 * this module only holds references to them (§16.4, §15.3, §7.4).
 */

import { EmploymentType, WorkArrangement } from "../profile/types";

/** SRS-005 §5.1. ARCHIVED is reversible; ACCEPTED/REJECTED/WITHDRAWN are outcomes. */
export type ApplicationStatus =
  | "PLANNED"
  | "DRAFT"
  | "APPLIED"
  | "SCREENING"
  | "INTERVIEWING"
  | "OFFER"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "ARCHIVED";

export type ApplicationPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

/** SRS-005 §7.2–7.4: how the application record came into existence. */
export type ApplicationOrigin = "MANUAL" | "JOB_POSTING" | "RECOMMENDATION";

/**
 * SRS-005 §9.3. Only USER is reachable through the HTTP surface; the
 * other sources exist so history can distinguish them once system,
 * integration, or confirmed-AI workflows are built.
 */
export type StatusChangeSource = "USER" | "SYSTEM" | "EXTERNAL" | "AI_CONFIRMED";

export interface Salary {
  min: number | null;
  max: number | null;
  currency: string | null;
}

/** SRS-005 §14: contextual to this application only, not a general contact book (§14.4). */
export interface ApplicationContact {
  name: string;
  role: string | null;
  organization: string | null;
  email: string | null;
  phone: string | null;
  profileUrl: string | null;
  notes: string | null;
}

export type ApplicationDocumentType =
  | "RESUME"
  | "COVER_LETTER"
  | "PORTFOLIO"
  | "CERTIFICATE"
  | "OFFER_LETTER"
  | "JOB_DESCRIPTION_SNAPSHOT"
  | "SUPPORTING_DOCUMENT"
  | "OTHER";

/**
 * SRS-005 §16: a reference into the owning subsystem (or an external
 * URL), never the document content itself. `versionId` preserves the
 * exact resume/cover-letter version used (§16.2, §16.3).
 */
export interface ApplicationDocumentReference {
  type: ApplicationDocumentType;
  referenceId: string | null;
  versionId: string | null;
  url: string | null;
  label: string | null;
}

export interface JobApplication {
  id: string;
  userId: string;
  companyName: string | null;
  companyWebsite: string | null;
  industry: string | null;
  jobTitle: string | null;
  jobDescription: string | null;
  jobLocation: string | null;
  employmentType: EmploymentType | null;
  workArrangement: WorkArrangement | null;
  salary: Salary;
  jobUrl: string | null;
  jobPostingId: string | null;
  sourceMatchId: string | null;
  origin: ApplicationOrigin;
  source: string | null;
  status: ApplicationStatus;
  /** Status to restore on un-archive; null unless status is ARCHIVED. */
  archivedFromStatus: ApplicationStatus | null;
  priority: ApplicationPriority;
  tags: string[];
  /** Private to the owner (SRS-005 §8.4, §28.3). */
  notes: string | null;
  contacts: ApplicationContact[];
  documents: ApplicationDocumentReference[];
  /** Submission date, preserved once known (SRS-005 §5.4). */
  appliedAt: string | null;
  lastActivityAt: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** SRS-005 §9.2. `fromStatus` is null for the record's initial status. */
export interface StatusChange {
  id: string;
  applicationId: string;
  userId: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  source: StatusChangeSource;
  actorUserId: string | null;
  note: string | null;
  changedAt: string;
}

/** SRS-005 §6.5, §11.1. */
export type ActivityType =
  | "APPLICATION_SUBMITTED"
  | "RECRUITER_CONTACTED"
  | "RECRUITER_RESPONSE"
  | "PHONE_SCREEN"
  | "TECHNICAL_ASSESSMENT"
  | "BEHAVIORAL_ASSESSMENT"
  | "INTERVIEW_SCHEDULED"
  | "INTERVIEW_COMPLETED"
  | "FOLLOW_UP_SENT"
  | "OFFER_RECEIVED"
  | "OFFER_ACCEPTED"
  | "OFFER_DECLINED"
  | "REJECTION_RECEIVED"
  | "WITHDRAWAL"
  | "OTHER";

/**
 * Append-only (SRS-005 §22.2). `occurredAt` is when the user says it
 * happened; `createdAt` is when it was recorded (§11.2).
 */
export interface ApplicationActivity {
  id: string;
  applicationId: string;
  userId: string;
  type: ActivityType;
  occurredAt: string;
  notes: string | null;
  contactName: string | null;
  createdAt: string;
}

/**
 * SRS-005 §12.1 lists "follow-up date" among deadline kinds, so planned
 * follow-ups (§13) are modeled as FOLLOW_UP deadlines rather than a
 * parallel entity with the same lifecycle.
 */
export type DeadlineType =
  | "SUBMISSION"
  | "ASSESSMENT"
  | "INTERVIEW"
  | "OFFER_RESPONSE"
  | "RESPONSE"
  | "FOLLOW_UP"
  | "OTHER";

export interface ApplicationDeadline {
  id: string;
  applicationId: string;
  userId: string;
  type: DeadlineType;
  dueAt: string;
  notes: string | null;
  contactName: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Derived at read time, never stored (SRS-005 §12.2, §12.4): a missed
 * deadline is reported as OVERDUE but never silently changes the
 * application's status.
 */
export type DeadlineState = "UPCOMING" | "OVERDUE" | "COMPLETED";

export interface DeadlineView extends ApplicationDeadline {
  state: DeadlineState;
}
