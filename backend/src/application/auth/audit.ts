import { AuditEventRepository } from "../../repositories/auth/types";

export async function writeAudit(
  auditEventRepository: AuditEventRepository,
  idGenerator: () => string,
  clock: () => Date,
  params: {
    eventType: string;
    userId: string | null;
    outcome: "success" | "failure";
    metadata?: Record<string, unknown>;
    requestId?: string | null;
  }
): Promise<void> {
  await auditEventRepository.insert({
    id: idGenerator(),
    eventType: params.eventType,
    userId: params.userId,
    requestId: params.requestId ?? null,
    outcome: params.outcome,
    metadata: params.metadata ?? {},
    createdAt: clock().toISOString(),
  });
}
