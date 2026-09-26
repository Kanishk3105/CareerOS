import { ApplicationStatus } from "../../domain/applications/types";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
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

/** Outcomes: the application's story is over, only archiving remains. */
export const TERMINAL_STATUSES: ApplicationStatus[] = ["ACCEPTED", "REJECTED", "WITHDRAWN"];

/** Statuses a record may be created in. ARCHIVED is only ever reached from a live record. */
export const INITIAL_STATUSES: ApplicationStatus[] = APPLICATION_STATUSES.filter((s) => s !== "ARCHIVED");

/**
 * SRS-005 §9.1 leaves exact transition rules to downstream design
 * (§43). The rules chosen here:
 *
 * - The pipeline only moves forward: once submitted, an application
 *   can't return to PLANNED/DRAFT, and a later stage may be reached
 *   directly (APPLIED → OFFER happens) but never walked back.
 * - Any live application can be WITHDRAWN (user chose to stop) or
 *   REJECTED once submitted. A declined offer is WITHDRAWN; a rescinded
 *   offer is REJECTED.
 * - ACCEPTED / REJECTED / WITHDRAWN are outcomes and can only be
 *   ARCHIVED afterwards.
 * - ARCHIVED is handled separately: it restores only to the status
 *   it was archived from, so un-archiving can't be used to rewrite
 *   the outcome (§22.2).
 */
const TRANSITIONS: Record<Exclude<ApplicationStatus, "ARCHIVED">, ApplicationStatus[]> = {
  PLANNED: ["DRAFT", "APPLIED", "WITHDRAWN", "ARCHIVED"],
  DRAFT: ["PLANNED", "APPLIED", "WITHDRAWN", "ARCHIVED"],
  APPLIED: ["SCREENING", "INTERVIEWING", "OFFER", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  SCREENING: ["INTERVIEWING", "OFFER", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  INTERVIEWING: ["OFFER", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  OFFER: ["ACCEPTED", "REJECTED", "WITHDRAWN", "ARCHIVED"],
  ACCEPTED: ["ARCHIVED"],
  REJECTED: ["ARCHIVED"],
  WITHDRAWN: ["ARCHIVED"],
};

export function allowedNextStatuses(current: ApplicationStatus, archivedFromStatus: ApplicationStatus | null): ApplicationStatus[] {
  if (current === "ARCHIVED") {
    return archivedFromStatus ? [archivedFromStatus] : [];
  }
  return TRANSITIONS[current];
}

export function canTransition(
  current: ApplicationStatus,
  next: ApplicationStatus,
  archivedFromStatus: ApplicationStatus | null
): boolean {
  return allowedNextStatuses(current, archivedFromStatus).includes(next);
}
