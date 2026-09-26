import { JobApplication } from "../../domain/applications/types";
import { NotFoundError, ValidationError } from "../../common/errors";
import { writeAudit } from "../auth/audit";
import { ApplicationDeps } from "./deps";

/**
 * SRS-005 §27.2/§27.3: the same 404 whether the application is
 * missing, deleted, or owned by someone else, so another user's
 * application ids are never confirmed to exist (IDOR).
 */
export async function loadOwnedApplication(deps: ApplicationDeps, userId: string, applicationId: string): Promise<JobApplication> {
  const application = await deps.jobApplicationRepository.findById(applicationId);
  if (!application || application.userId !== userId || application.deletedAt !== null) {
    throw new NotFoundError("Application not found");
  }
  return application;
}

/** SRS-005 §5.11: archived applications are kept for reference, not worked on. */
export function assertNotArchived(application: JobApplication): void {
  if (application.status === "ARCHIVED") {
    throw new ValidationError("Archived applications are read-only; restore the application before changing it");
  }
}

/**
 * SRS-005 §32.1. Metadata carries ids, statuses, and field names only —
 * never notes, contacts, company names, or job content (§28.5, §32.2).
 */
export async function auditApplicationEvent(
  deps: ApplicationDeps,
  eventType: string,
  userId: string,
  metadata: Record<string, unknown>
): Promise<void> {
  await writeAudit(deps.auditEventRepository, deps.idGenerator, deps.clock, {
    eventType,
    userId,
    outcome: "success",
    metadata,
  });
}
