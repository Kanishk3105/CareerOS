import Database from "better-sqlite3";
import { AuditEvent } from "../../domain/auth/types";
import { AuditEventRepository } from "../auth/types";

export class SqliteAuditEventRepository implements AuditEventRepository {
  constructor(private readonly db: Database.Database) {}

  async insert(event: AuditEvent): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO audit_events (id, event_type, user_id, request_id, outcome, metadata, created_at)
         VALUES (@id, @eventType, @userId, @requestId, @outcome, @metadata, @createdAt)`
      )
      .run({
        id: event.id,
        eventType: event.eventType,
        userId: event.userId,
        requestId: event.requestId,
        outcome: event.outcome,
        metadata: JSON.stringify(event.metadata),
        createdAt: event.createdAt,
      });
  }

  async listByUser(userId: string, limit: number): Promise<AuditEvent[]> {
    const rows = this.db
      .prepare("SELECT * FROM audit_events WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?")
      .all(userId, limit) as Array<{
      id: string;
      event_type: string;
      user_id: string | null;
      request_id: string | null;
      outcome: string;
      metadata: string;
      created_at: string;
    }>;
    return rows.map((r) => ({
      id: r.id,
      eventType: r.event_type,
      userId: r.user_id,
      requestId: r.request_id,
      outcome: r.outcome as AuditEvent["outcome"],
      metadata: JSON.parse(r.metadata),
      createdAt: r.created_at,
    }));
  }
}
