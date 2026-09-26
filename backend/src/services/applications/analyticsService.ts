import { ApplicationStatus, JobApplication, StatusChange } from "../../domain/applications/types";
import { APPLICATION_STATUSES, TERMINAL_STATUSES } from "./statusTransitions";

export interface ApplicationRates {
  /** Percent of submitted applications that got any employer response. */
  response: number | null;
  interview: number | null;
  offer: number | null;
}

export interface ApplicationAnalytics {
  total: number;
  active: number;
  archived: number;
  byStatus: Record<ApplicationStatus, number>;
  submitted: number;
  responded: number;
  interviewed: number;
  offers: number;
  accepted: number;
  rejected: number;
  withdrawn: number;
  rates: ApplicationRates;
}

const SUBMITTED: ApplicationStatus[] = ["APPLIED", "SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED", "REJECTED"];
const RESPONDED: ApplicationStatus[] = ["SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED", "REJECTED"];
const INTERVIEWED: ApplicationStatus[] = ["INTERVIEWING"];
const OFFERED: ApplicationStatus[] = ["OFFER", "ACCEPTED"];

function percent(part: number, whole: number): number | null {
  // null, not 0: with nothing submitted there is no rate to report,
  // and 0% would read as a (bad) outcome (SRS-005 §21.3).
  return whole === 0 ? null : Math.round((part / whole) * 1000) / 10;
}

/**
 * SRS-005 §21. Deterministic counts from the user's own authoritative
 * records only — no estimates or predictions (§21.3, §21.4).
 *
 * Milestones count what an application EVER reached, taken from its
 * status history, so archiving a rejected application still counts it
 * as rejected, and an offer that was later declined still counts as an
 * offer. Rates use submitted applications as the denominator: plans and
 * drafts never had a chance to get a response.
 */
export function computeApplicationAnalytics(applications: JobApplication[], history: StatusChange[]): ApplicationAnalytics {
  const reached = new Map<string, Set<ApplicationStatus>>();
  for (const app of applications) {
    reached.set(app.id, new Set([app.status]));
  }
  for (const change of history) {
    reached.get(change.applicationId)?.add(change.toStatus);
  }

  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<ApplicationStatus, number>;
  let active = 0;
  for (const app of applications) {
    byStatus[app.status] += 1;
    if (app.status !== "ARCHIVED" && !TERMINAL_STATUSES.includes(app.status)) active += 1;
  }

  const countReaching = (statuses: ApplicationStatus[], extra?: (app: JobApplication) => boolean): number =>
    applications.filter((app) => {
      const set = reached.get(app.id)!;
      return statuses.some((s) => set.has(s)) || (extra?.(app) ?? false);
    }).length;

  const submitted = countReaching(SUBMITTED, (app) => app.appliedAt !== null);
  const responded = countReaching(RESPONDED);
  const interviewed = countReaching(INTERVIEWED);
  const offers = countReaching(OFFERED);

  return {
    total: applications.length,
    active,
    archived: byStatus.ARCHIVED,
    byStatus,
    submitted,
    responded,
    interviewed,
    offers,
    accepted: countReaching(["ACCEPTED"]),
    rejected: countReaching(["REJECTED"]),
    withdrawn: countReaching(["WITHDRAWN"]),
    rates: {
      response: percent(responded, submitted),
      interview: percent(interviewed, submitted),
      offer: percent(offers, submitted),
    },
  };
}
