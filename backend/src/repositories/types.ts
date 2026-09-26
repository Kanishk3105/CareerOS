import { CareerMemory, CareerProfile, JobPosting, StoredMatch } from "../domain/matching/types";

/**
 * Repository interfaces (ARCH-003 §15). Application/domain code depends
 * only on these; concrete storage (SQLite today, Postgres later per
 * ARCH-005 §4) is swappable behind them without touching business logic.
 */

export interface CareerProfileRepository {
  findByUserId(userId: string): Promise<CareerProfile | null>;
}

export interface CareerMemoryRepository {
  findByUserId(userId: string): Promise<CareerMemory | null>;
}

export interface JobListQuery {
  search?: string | undefined;
  page: number;
  pageSize: number;
}

export interface JobPostingRepository {
  findById(jobId: string): Promise<JobPosting | null>;
  /** ACTIVE postings only, newest first (the browsable catalog). */
  list(query: JobListQuery): Promise<{ items: JobPosting[]; total: number }>;
}

export interface MatchResultRepository {
  save(match: StoredMatch): Promise<void>;
  findById(matchId: string): Promise<StoredMatch | null>;
  listByUser(userId: string, limit: number): Promise<StoredMatch[]>;
}
