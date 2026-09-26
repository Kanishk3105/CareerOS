import { JobApplication } from "../../domain/applications/types";
import { ConflictError, ValidationError } from "../../common/errors";
import { validateUpdateApplication } from "../../services/applications/validation";
import { assertNotArchived, auditApplicationEvent, loadOwnedApplication } from "./access";
import { ApplicationDeps } from "./deps";

export function staleVersionError(currentVersion: number): ConflictError {
  return new ConflictError("The application was changed by another request; reload it and try again", { currentVersion });
}

/**
 * SRS-005-FR-003, §8.2. Partial update: only provided fields change;
 * arrays (tags, contacts, documents) and salary are replaced as a whole.
 * Status is deliberately not editable here — it goes through
 * ChangeApplicationStatusUseCase so every change lands in history (§9.2).
 *
 * Concurrency (SRS-005 §35 "concurrent application updates"): clients
 * may send the `version` they last read; a mismatch is a 409 rather
 * than a silent last-write-wins. The write itself is version-guarded
 * too, which also catches a race between this read and the write.
 */
export class UpdateApplicationUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string, input: unknown): Promise<JobApplication> {
    const now = this.deps.clock();
    const { problems, value } = validateUpdateApplication(input, now);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const existing = await loadOwnedApplication(this.deps, userId, applicationId);
    assertNotArchived(existing);
    if (value.version !== undefined && value.version !== existing.version) {
      throw staleVersionError(existing.version);
    }

    const updated: JobApplication = {
      ...existing,
      ...value.fields,
      version: existing.version + 1,
      updatedAt: now.toISOString(),
    };

    if (!updated.companyName && !updated.jobTitle) {
      throw new ValidationError("companyName or jobTitle is required");
    }
    if (updated.appliedAt && (updated.status === "PLANNED" || updated.status === "DRAFT")) {
      throw new ValidationError(`appliedAt cannot be set while the application is ${updated.status}`);
    }

    const written = await this.deps.jobApplicationRepository.update(updated, existing.version);
    if (!written) {
      const current = await loadOwnedApplication(this.deps, userId, applicationId);
      throw staleVersionError(current.version);
    }

    await auditApplicationEvent(this.deps, "APPLICATION_UPDATED", userId, {
      applicationId,
      fields: Object.keys(value.fields),
    });
    return updated;
  }
}
