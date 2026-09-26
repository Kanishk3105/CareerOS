import { AuditEvent } from "../../domain/auth/types";
import { AuditEventRepository } from "../../repositories/auth/types";
import { ValidationError } from "../../common/errors";

export type ActivityEntry = Pick<AuditEvent, "id" | "eventType" | "outcome" | "metadata" | "createdAt">;

const MAX_LIMIT = 100;

/**
 * The user's own activity trail, read from the audit log (ARCH-013,
 * SRS-005 §32). Audit metadata already holds only ids, statuses and
 * field names — never notes, contact details or job content — so it is
 * safe to show back to its owner. Request ids stay internal.
 */
export class ListActivityUseCase {
  constructor(private readonly audit: AuditEventRepository) {}

  async execute(userId: string, rawLimit: unknown): Promise<ActivityEntry[]> {
    let limit = 50;
    if (rawLimit !== undefined) {
      if (typeof rawLimit !== "string" || !/^\d+$/.test(rawLimit) || Number(rawLimit) < 1 || Number(rawLimit) > MAX_LIMIT) {
        throw new ValidationError(`limit must be an integer between 1 and ${MAX_LIMIT}`);
      }
      limit = Number(rawLimit);
    }
    const events = await this.audit.listByUser(userId, limit);
    return events.map(({ id, eventType, outcome, metadata, createdAt }) => ({ id, eventType, outcome, metadata, createdAt }));
  }
}
