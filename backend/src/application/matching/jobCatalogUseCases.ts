import { JobPosting, StoredMatch } from "../../domain/matching/types";
import { JobPostingRepository, MatchResultRepository } from "../../repositories/types";
import { NotFoundError, ValidationError } from "../../common/errors";

const MAX_PAGE_SIZE = 50;

function positiveInt(raw: unknown, name: string, fallback: number): number {
  if (raw === undefined) return fallback;
  if (typeof raw !== "string" || !/^\d+$/.test(raw) || Number(raw) < 1) {
    throw new ValidationError(`${name} must be a positive integer`);
  }
  return Number(raw);
}

/**
 * Read side of the job catalog (SRS-010 §13: postings stay owned by the
 * Job Recommendation Engine; this only exposes them for browsing).
 * Only ACTIVE postings are listed; a single posting can still be opened
 * by id so an application that references it keeps working.
 */
export class ListJobsUseCase {
  constructor(private readonly jobs: JobPostingRepository) {}

  async execute(query: Record<string, unknown>): Promise<{ items: JobPosting[]; page: number; pageSize: number; total: number }> {
    const unknown = Object.keys(query).filter((k) => !["search", "page", "pageSize"].includes(k));
    if (unknown.length > 0) throw new ValidationError(`Unknown query parameter: ${unknown.join(", ")}`);
    if (query.search !== undefined && (typeof query.search !== "string" || query.search.length > 200)) {
      throw new ValidationError("search must be a single string of at most 200 characters");
    }
    const page = positiveInt(query.page, "page", 1);
    const pageSize = positiveInt(query.pageSize, "pageSize", 20);
    if (pageSize > MAX_PAGE_SIZE) throw new ValidationError(`pageSize must be at most ${MAX_PAGE_SIZE}`);
    const search = typeof query.search === "string" && query.search.trim() ? query.search : undefined;
    const result = await this.jobs.list({ search, page, pageSize });
    return { ...result, page, pageSize };
  }
}

export class GetJobUseCase {
  constructor(private readonly jobs: JobPostingRepository) {}

  async execute(jobId: string): Promise<JobPosting> {
    const job = await this.jobs.findById(jobId);
    if (!job) throw new NotFoundError("Job posting not found");
    return job;
  }
}

export interface MatchSummary extends StoredMatch {
  job: { title: string; company: string; location: string; status: string } | null;
}

/** The caller's own match history, newest first, with enough job context to display it. */
export class ListMatchesUseCase {
  constructor(
    private readonly matches: MatchResultRepository,
    private readonly jobs: JobPostingRepository
  ) {}

  async execute(userId: string, rawLimit: unknown): Promise<MatchSummary[]> {
    const limit = positiveInt(rawLimit, "limit", 20);
    if (limit > MAX_PAGE_SIZE) throw new ValidationError(`limit must be at most ${MAX_PAGE_SIZE}`);
    const matches = await this.matches.listByUser(userId, limit);
    const jobIds = [...new Set(matches.map((m) => m.jobId))];
    const jobs = new Map((await Promise.all(jobIds.map((id) => this.jobs.findById(id)))).filter((j): j is JobPosting => j !== null).map((j) => [j.id, j]));
    return matches.map((m) => {
      const job = jobs.get(m.jobId);
      return { ...m, job: job ? { title: job.title, company: job.company, location: job.location, status: job.status } : null };
    });
  }
}
