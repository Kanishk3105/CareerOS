import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { SqliteMemoryItemRepository } from "../src/repositories/sqlite/memoryItemRepository";
import { MemoryCategory, MemoryItem } from "../src/domain/memory/types";
import { CareerMemory } from "../src/domain/matching/types";

/**
 * Job Matching no longer owns memory data — it reads the real
 * `memory_items` table through SqliteCareerMemoryRepository's
 * read-only projection. Tests seed real MemoryItem rows (one per
 * target role / preferred industry / career goal), each marked
 * AI_CONTEXT so the read-only projection picks them up, matching the
 * visibility contract enforced there.
 */
export async function seedCareerMemory(db: Database.Database, cm: CareerMemory): Promise<void> {
  const repo = new SqliteMemoryItemRepository(db);

  const rows: Array<[string, MemoryCategory]> = [
    ...cm.targetRoles.map((content): [string, MemoryCategory] => [content, "JOB_PREFERENCES"]),
    ...cm.preferredIndustries.map((content): [string, MemoryCategory] => [content, "CAREER_INTERESTS"]),
    ...cm.careerGoals.map((content): [string, MemoryCategory] => [content, "CAREER_GOALS"]),
  ];

  for (const [content, category] of rows) {
    const item: MemoryItem = {
      id: randomUUID(),
      userId: cm.userId,
      category,
      content,
      provenance: { sourceSubsystem: null, sourceRecordId: null, sourceTimestamp: null, createdBy: "USER" },
      confidence: "HIGH",
      visibility: "AI_CONTEXT",
      status: "ACTIVE",
      supersededByItemId: null,
      version: 1,
      createdAt: cm.updatedAt,
      updatedAt: cm.updatedAt,
      deletedAt: null,
    };
    await repo.insert(item);
  }
}
