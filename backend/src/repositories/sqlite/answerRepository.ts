import Database from "better-sqlite3";
import { QuestionCategory, SavedAnswer } from "../../domain/apply/types";

export interface AnswerRepository {
  listByUser(userId: string): Promise<SavedAnswer[]>;
  findByKey(userId: string, questionKey: string): Promise<SavedAnswer | null>;
  /** Insert or replace the answer for (user, key); bumps the version on replace. */
  upsert(answer: SavedAnswer): Promise<SavedAnswer>;
  delete(userId: string, questionKey: string): Promise<boolean>;
  markUsed(userId: string, questionKeys: string[], usedAt: string): Promise<void>;
}

interface Row {
  id: string;
  user_id: string;
  question_key: string;
  label: string;
  answer: string;
  category: string;
  sensitive: number;
  use_count: number;
  last_used_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

function toDomain(row: Row): SavedAnswer {
  return {
    id: row.id,
    userId: row.user_id,
    questionKey: row.question_key,
    label: row.label,
    answer: row.answer,
    category: row.category as QuestionCategory,
    sensitive: row.sensitive === 1,
    useCount: row.use_count,
    lastUsedAt: row.last_used_at,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteAnswerRepository implements AnswerRepository {
  constructor(private readonly db: Database.Database) {}

  async listByUser(userId: string): Promise<SavedAnswer[]> {
    return (this.db.prepare("SELECT * FROM application_answers WHERE user_id = ? ORDER BY category, label").all(userId) as Row[]).map(toDomain);
  }

  async findByKey(userId: string, questionKey: string): Promise<SavedAnswer | null> {
    const row = this.db.prepare("SELECT * FROM application_answers WHERE user_id = ? AND question_key = ?").get(userId, questionKey) as Row | undefined;
    return row ? toDomain(row) : null;
  }

  async upsert(answer: SavedAnswer): Promise<SavedAnswer> {
    this.db
      .prepare(
        `INSERT INTO application_answers (id, user_id, question_key, label, answer, category, sensitive, use_count, last_used_at, version, created_at, updated_at)
         VALUES (@id, @userId, @questionKey, @label, @answer, @category, @sensitive, 0, NULL, 1, @createdAt, @updatedAt)
         ON CONFLICT(user_id, question_key) DO UPDATE SET
           label = excluded.label,
           answer = excluded.answer,
           category = excluded.category,
           sensitive = excluded.sensitive,
           version = application_answers.version + 1,
           updated_at = excluded.updated_at`
      )
      .run({ ...answer, sensitive: answer.sensitive ? 1 : 0 });
    return (await this.findByKey(answer.userId, answer.questionKey))!;
  }

  async delete(userId: string, questionKey: string): Promise<boolean> {
    return this.db.prepare("DELETE FROM application_answers WHERE user_id = ? AND question_key = ?").run(userId, questionKey).changes === 1;
  }

  async markUsed(userId: string, questionKeys: string[], usedAt: string): Promise<void> {
    const stmt = this.db.prepare("UPDATE application_answers SET use_count = use_count + 1, last_used_at = ? WHERE user_id = ? AND question_key = ?");
    for (const key of questionKeys) stmt.run(usedAt, userId, key);
  }
}
