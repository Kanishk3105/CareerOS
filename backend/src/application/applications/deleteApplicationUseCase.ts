import { auditApplicationEvent, loadOwnedApplication } from "./access";
import { ApplicationDeps } from "./deps";
import { staleVersionError } from "./updateApplicationUseCase";

/**
 * SRS-005 §8.6, §28.6. Soft delete, matching Career Memory: the
 * application disappears from every read path (detail, list, search,
 * analytics, dashboard) but the row and its history are retained, so
 * nothing is irreversibly destroyed before a retention policy decides
 * when to purge.
 */
export class DeleteApplicationUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, applicationId: string): Promise<void> {
    const existing = await loadOwnedApplication(this.deps, userId, applicationId);
    const timestamp = this.deps.clock().toISOString();

    const written = await this.deps.jobApplicationRepository.update(
      { ...existing, deletedAt: timestamp, updatedAt: timestamp, version: existing.version + 1 },
      existing.version
    );
    if (!written) {
      // Lost a race: a concurrent delete makes this reload 404, a concurrent edit reports the new version.
      const current = await loadOwnedApplication(this.deps, userId, applicationId);
      throw staleVersionError(current.version);
    }

    await auditApplicationEvent(this.deps, "APPLICATION_DELETED", userId, { applicationId });
  }
}
