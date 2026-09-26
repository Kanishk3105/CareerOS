import { JobApplication, StatusChange } from "../../domain/applications/types";
import { ValidationError } from "../../common/errors";
import { allowedNextStatuses, APPLICATION_STATUSES, canTransition } from "../../services/applications/statusTransitions";
import { validateChangeStatus } from "../../services/applications/validation";
import { auditApplicationEvent, loadOwnedApplication } from "./access";
import { ApplicationDeps } from "./deps";
import { staleVersionError } from "./updateApplicationUseCase";

/**
 * SRS-005-FR-004/005, §8.3, §8.7, §9. The application row and its
 * history entry are written in one transaction (§26.2).
 *
 * Archiving remembers the status it came from; restoring can only go
 * back to that status (see statusTransitions.ts).
 *
 * Moving to APPLIED records the submission date (§5.4): the one the
 * user gives, else an earlier one already on the record, else now —
 * the moment they told us they applied.
 */
export class ChangeApplicationStatusUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string, input: unknown): Promise<JobApplication> {
    const now = this.deps.clock();
    const { problems, value } = validateChangeStatus(input, APPLICATION_STATUSES, now);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const existing = await loadOwnedApplication(this.deps, userId, applicationId);
    if (value.version !== undefined && value.version !== existing.version) {
      throw staleVersionError(existing.version);
    }
    if (value.status === existing.status) {
      throw new ValidationError(`Application is already ${existing.status}`);
    }
    if (!canTransition(existing.status, value.status, existing.archivedFromStatus)) {
      const allowed = allowedNextStatuses(existing.status, existing.archivedFromStatus);
      throw new ValidationError(
        `Cannot change status from ${existing.status} to ${value.status}. Allowed: ${allowed.join(", ") || "none"}`
      );
    }
    if (value.appliedAt && value.status !== "APPLIED") {
      throw new ValidationError("appliedAt can only be given when moving to APPLIED");
    }

    const timestamp = now.toISOString();
    const updated: JobApplication = {
      ...existing,
      status: value.status,
      archivedFromStatus: value.status === "ARCHIVED" ? existing.status : null,
      appliedAt: value.status === "APPLIED" ? value.appliedAt ?? existing.appliedAt ?? timestamp : existing.appliedAt,
      lastActivityAt: timestamp,
      version: existing.version + 1,
      updatedAt: timestamp,
    };

    const change: StatusChange = {
      id: this.deps.idGenerator(),
      applicationId,
      userId,
      fromStatus: existing.status,
      toStatus: value.status,
      source: "USER",
      actorUserId: userId,
      note: value.note,
      changedAt: timestamp,
    };

    const written = await this.deps.jobApplicationRepository.changeStatus(updated, existing.version, change);
    if (!written) {
      const current = await loadOwnedApplication(this.deps, userId, applicationId);
      throw staleVersionError(current.version);
    }

    await auditApplicationEvent(this.deps, "APPLICATION_STATUS_CHANGED", userId, {
      applicationId,
      fromStatus: existing.status,
      toStatus: value.status,
    });
    return updated;
  }
}
