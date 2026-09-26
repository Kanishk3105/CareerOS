import Database from "better-sqlite3";
import { MemoryCategory, MemoryItem } from "../../domain/memory/types";
import { MemoryItemRepository, MemoryListFilter } from "../memory/types";

interface Row {
  id: string;
  user_id: string;
  category: string;
  content: string;
  source_subsystem: string | null;
  source_record_id: string | null;
  source_timestamp: string | null;
  created_by: string;
  confidence: string;
  visibility: string;
  status: string;
  superseded_by_item_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function toDomain(row: Row): MemoryItem {
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category as MemoryCategory,
    content: row.content,
    provenance: {
      sourceSubsystem: row.source_subsystem,
      sourceRecordId: row.source_record_id,
      sourceTimestamp: row.source_timestamp,
      createdBy: row.created_by as MemoryItem["provenance"]["createdBy"],
    },
    confidence: row.confidence as MemoryItem["confidence"],
    visibility: row.visibility as MemoryItem["visibility"],
    status: row.status as MemoryItem["status"],
    supersededByItemId: row.superseded_by_item_id,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toRow(item: MemoryItem) {
  return {
    id: item.id,
    userId: item.userId,
    category: item.category,
    content: item.content,
    sourceSubsystem: item.provenance.sourceSubsystem,
    sourceRecordId: item.provenance.sourceRecordId,
    sourceTimestamp: item.provenance.sourceTimestamp,
    createdBy: item.provenance.createdBy,
    confidence: item.confidence,
    visibility: item.visibility,
    status: item.status,
    supersededByItemId: item.supersededByItemId,
    version: item.version,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    deletedAt: item.deletedAt,
  };
}

export class SqliteMemoryItemRepository implements MemoryItemRepository {
  constructor(private readonly db: Database.Database) {}

  async insert(item: MemoryItem): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO memory_items (id, user_id, category, content, source_subsystem, source_record_id, source_timestamp, created_by, confidence, visibility, status, superseded_by_item_id, version, created_at, updated_at, deleted_at)
         VALUES (@id, @userId, @category, @content, @sourceSubsystem, @sourceRecordId, @sourceTimestamp, @createdBy, @confidence, @visibility, @status, @supersededByItemId, @version, @createdAt, @updatedAt, @deletedAt)`
      )
      .run(toRow(item));
  }

  async findById(itemId: string): Promise<MemoryItem | null> {
    const row = this.db.prepare("SELECT * FROM memory_items WHERE id = ?").get(itemId) as Row | undefined;
    return row ? toDomain(row) : null;
  }

  async update(item: MemoryItem): Promise<void> {
    this.db
      .prepare(
        `UPDATE memory_items SET
           category = @category,
           content = @content,
           source_subsystem = @sourceSubsystem,
           source_record_id = @sourceRecordId,
           source_timestamp = @sourceTimestamp,
           created_by = @createdBy,
           confidence = @confidence,
           visibility = @visibility,
           status = @status,
           superseded_by_item_id = @supersededByItemId,
           version = @version,
           updated_at = @updatedAt,
           deleted_at = @deletedAt
         WHERE id = @id`
      )
      .run(toRow(item));
  }

  async listByUser(userId: string, filter: MemoryListFilter = {}): Promise<MemoryItem[]> {
    const clauses = ["user_id = ?"];
    const params: unknown[] = [userId];

    // Normal retrieval only ever surfaces the current, ACTIVE fact for
    // a given memory slot — SUPERSEDED (historical) and DELETED items
    // are audit trail, not part of "the user's memory" (SRS-009 §23,
    // FR-017). `includeDeleted` is really "include full history" and
    // drops the status filter entirely.
    if (!filter.includeDeleted) {
      clauses.push("status = 'ACTIVE'");
    }
    if (filter.categories && filter.categories.length > 0) {
      clauses.push(`category IN (${filter.categories.map(() => "?").join(",")})`);
      params.push(...filter.categories);
    }
    if (filter.visibilities && filter.visibilities.length > 0) {
      clauses.push(`visibility IN (${filter.visibilities.map(() => "?").join(",")})`);
      params.push(...filter.visibilities);
    }

    const rows = this.db
      .prepare(`SELECT * FROM memory_items WHERE ${clauses.join(" AND ")} ORDER BY updated_at DESC`)
      .all(...params) as Row[];
    return rows.map(toDomain);
  }

  async findActiveDuplicate(
    userId: string,
    category: MemoryCategory,
    normalizedContent: string,
    createdBy: string
  ): Promise<MemoryItem | null> {
    const rows = this.db
      .prepare(
        `SELECT * FROM memory_items WHERE user_id = ? AND category = ? AND status = 'ACTIVE' AND created_by = ?`
      )
      .all(userId, category, createdBy) as Row[];
    const match = rows.find((row) => row.content.trim().toLowerCase() === normalizedContent);
    return match ? toDomain(match) : null;
  }
}
