import { ApplicationDeadline, DeadlineState, DeadlineView } from "../../domain/applications/types";

/** SRS-005 §12.2/§12.4: derived from the clock, never persisted, never changes application status. */
export function deadlineState(deadline: ApplicationDeadline, now: Date): DeadlineState {
  if (deadline.completedAt) return "COMPLETED";
  return new Date(deadline.dueAt).getTime() < now.getTime() ? "OVERDUE" : "UPCOMING";
}

export function toDeadlineView(deadline: ApplicationDeadline, now: Date): DeadlineView {
  return { ...deadline, state: deadlineState(deadline, now) };
}
