import Database from "better-sqlite3";
import { StoredMatch } from "../../domain/matching/types";
import { MatchResultRepository } from "../types";

interface Row {
  id: string;
  user_id: string;
  job_id: string;
  score: number;
  matched_requirements: string;
  missing_requirements: string;
  risks: string;
  recommendation: string;
  confidence: string;
  provenance: string;
  created_at: string;
}

function toDomain(row: Row): StoredMatch {
  return {
    id: row.id,
    userId: row.user_id,
    jobId: row.job_id,
    score: row.score,
    matchedRequirements: JSON.parse(row.matched_requirements),
    missingRequirements: JSON.parse(row.missing_requirements),
    risks: JSON.parse(row.risks),
    recommendation: row.recommendation as StoredMatch["recommendation"],
    confidence: row.confidence as StoredMatch["confidence"],
    provenance: JSON.parse(row.provenance),
    createdAt: row.created_at,
  };
}

export class SqliteMatchResultRepository implements MatchResultRepository {
  constructor(private readonly db: Database.Database) {}

  async save(match: StoredMatch): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO match_results (id, user_id, job_id, score, matched_requirements, missing_requirements, risks, recommendation, confidence, provenance, created_at)
         VALUES (@id, @userId, @jobId, @score, @matchedRequirements, @missingRequirements, @risks, @recommendation, @confidence, @provenance, @createdAt)`
      )
      .run({
        id: match.id,
        userId: match.userId,
        jobId: match.jobId,
        score: match.score,
        matchedRequirements: JSON.stringify(match.matchedRequirements),
        missingRequirements: JSON.stringify(match.missingRequirements),
        risks: JSON.stringify(match.risks),
        recommendation: match.recommendation,
        confidence: match.confidence,
        provenance: JSON.stringify(match.provenance),
        createdAt: match.createdAt,
      });
  }

  async findById(matchId: string): Promise<StoredMatch | null> {
    const row = this.db.prepare("SELECT * FROM match_results WHERE id = ?").get(matchId) as
      | Row
      | undefined;
    return row ? toDomain(row) : null;
  }

  async listByUser(userId: string, limit: number): Promise<StoredMatch[]> {
    const rows = this.db
      .prepare("SELECT * FROM match_results WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
      .all(userId, limit) as Row[];
    return rows.map(toDomain);
  }
}
