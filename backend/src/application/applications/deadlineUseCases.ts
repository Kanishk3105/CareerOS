import { ApplicationActivity, ApplicationDeadline, DeadlineView } from "../../domain/applications/types";
import { NotFoundError, ValidationError } from "../../common/errors";
import { toDeadlineView } from "../../services/applications/deadlines";
import { validateCreateDeadline, validateUpdateDeadline } from "../../services/applications/validation";
import { assertNotArchived, auditApplicationEvent, loadOwnedApplication } from "./access";
import { ApplicationDeps } from "./deps";

export interface AddDeadlineResult {
  deadline: DeadlineView;
  created: boolean;
}

/**
 * SRS-005-FR-008, §12, §13. Adding the same open deadline twice (same
 * type and due time) returns the existing one instead of creating a
 * duplicate reminder (§35 "duplicate follow-up").
 */
export class AddApplicationDeadlineUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string, input: unknown): Promise<AddDeadlineResult> {
    const { problems, value } = validateCreateDeadline(input);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const application = await loadOwnedApplication(this.deps, userId, applicationId);
    assertNotArchived(application);
    const now = this.deps.clock();

    const existing = await this.deps.jobApplicationRepository.findOpenDeadline(application.id, value.type, value.dueAt);
    if (existing) {
      return { deadline: toDeadlineView(existing, now), created: false };
    }

    const timestamp = now.toISOString();
    const deadline: ApplicationDeadline = {
      id: this.deps.idGenerator(),
      applicationId: application.id,
      userId,
      type: value.type,
      dueAt: value.dueAt,
      notes: value.notes,
      contactName: value.contactName,
      completedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await this.deps.jobApplicationRepository.addDeadline(deadline);
    await auditApplicationEvent(this.deps, "APPLICATION_DEADLINE_ADDED", userId, {
      applicationId,
      deadlineId: deadline.id,
      type: deadline.type,
    });
    return { deadline: toDeadlineView(deadline, now), created: true };
  }
}

/**
 * Edits, completes, or reopens a deadline. Completing a FOLLOW_UP
 * records a FOLLOW_UP_SENT activity in the same transaction (§13.3),
 * so the timeline shows the follow-up actually happened. Reopening
 * doesn't remove that activity: history is append-only (§22.2).
 */
export class UpdateApplicationDeadlineUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string, deadlineId: string, input: unknown): Promise<DeadlineView> {
    const { problems, value } = validateUpdateDeadline(input);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const application = await loadOwnedApplication(this.deps, userId, applicationId);
    assertNotArchived(application);
    const existing = await this.deps.jobApplicationRepository.findDeadline(deadlineId);
    if (!existing || existing.applicationId !== application.id) {
      throw new NotFoundError("Deadline not found");
    }

    const now = this.deps.clock();
    const timestamp = now.toISOString();
    const completing = value.completed === true && existing.completedAt === null;

    const updated: ApplicationDeadline = {
      ...existing,
      dueAt: value.dueAt ?? existing.dueAt,
      notes: value.notes !== undefined ? value.notes : existing.notes,
      contactName: value.contactName !== undefined ? value.contactName : existing.contactName,
      completedAt: value.completed === undefined ? existing.completedAt : value.completed ? existing.completedAt ?? timestamp : null,
      updatedAt: timestamp,
    };

    const completionActivity: ApplicationActivity | null =
      completing && existing.type === "FOLLOW_UP"
        ? {
            id: this.deps.idGenerator(),
            applicationId: application.id,
            userId,
            type: "FOLLOW_UP_SENT",
            occurredAt: timestamp,
            notes: updated.notes,
            contactName: updated.contactName,
            createdAt: timestamp,
          }
        : null;

    await this.deps.jobApplicationRepository.updateDeadline(updated, completionActivity);
    await auditApplicationEvent(this.deps, "APPLICATION_DEADLINE_UPDATED", userId, {
      applicationId,
      deadlineId,
      completed: updated.completedAt !== null,
    });
    return toDeadlineView(updated, now);
  }
}
