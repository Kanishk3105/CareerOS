import Database from "better-sqlite3";
import { CareerMemory } from "../../domain/matching/types";
import { CareerMemoryRepository } from "../types";

/**
 * Job Matching does not own Career Memory (SRS-009 §3: Career Memory
 * remains outside another subsystem's ownership only in the other
 * direction — Job Recommendation's job/matching data isn't Career
 * Memory's to own, and equally Job Matching isn't Career Memory's
 * owner). This adapter reads the real `memory_items` table — owned
 * and written exclusively by the Career Memory module — the same
 * pattern used for the Career Profile projection.
 *
 * Job Matching is treated as an automated consumer, not the user
 * themself: it only ever sees items the user marked AI_CONTEXT or
 * SHARED, never PRIVATE ones (SRS-009-AI-002..004, §75 privacy).
 */
interface Row {
  category: string;
  content: string;
  updated_at: string;
}

const TARGET_ROLE_CATEGORIES = ["JOB_PREFERENCES", "PROFESSIONAL_OBJECTIVES"];
const PREFERRED_INDUSTRY_CATEGORIES = ["CAREER_INTERESTS"];
const CAREER_GOAL_CATEGORIES = ["CAREER_GOALS"];
const CONSUMABLE_CATEGORIES = [...TARGET_ROLE_CATEGORIES, ...PREFERRED_INDUSTRY_CATEGORIES, ...CAREER_GOAL_CATEGORIES];

export class SqliteCareerMemoryRepository implements CareerMemoryRepository {
  constructor(private readonly db: Database.Database) {}

  async findByUserId(userId: string): Promise<CareerMemory | null> {
    const placeholders = CONSUMABLE_CATEGORIES.map(() => "?").join(",");
    const rows = this.db
      .prepare(
        `SELECT category, content, updated_at FROM memory_items
         WHERE user_id = ? AND status = 'ACTIVE' AND visibility IN ('AI_CONTEXT', 'SHARED')
         AND category IN (${placeholders})`
      )
      .all(userId, ...CONSUMABLE_CATEGORIES) as Row[];

    if (rows.length === 0) {
      return null;
    }

    const bucket = (categories: string[]): string[] =>
      rows.filter((r) => categories.includes(r.category)).map((r) => r.content);
    const latestUpdatedAt = rows.reduce((max, r) => (r.updated_at > max ? r.updated_at : max), rows[0]!.updated_at);

    return {
      id: `memory:${userId}`,
      userId,
      targetRoles: bucket(TARGET_ROLE_CATEGORIES),
      preferredIndustries: bucket(PREFERRED_INDUSTRY_CATEGORIES),
      careerGoals: bucket(CAREER_GOAL_CATEGORIES),
      version: 1,
      updatedAt: latestUpdatedAt,
    };
  }
}
