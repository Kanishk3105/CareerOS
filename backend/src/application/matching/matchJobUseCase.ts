import { randomUUID } from "node:crypto";
import { MatchResult, StoredMatch } from "../../domain/matching/types";
import {
  CareerMemoryRepository,
  CareerProfileRepository,
  JobPostingRepository,
  MatchResultRepository,
} from "../../repositories/types";
import { ALGORITHM_VERSION, computeMatch } from "../../services/matching/matchingService";
import { NotFoundError } from "../../common/errors";

export interface MatchJobUseCaseDeps {
  careerProfileRepository: CareerProfileRepository;
  careerMemoryRepository: CareerMemoryRepository;
  jobPostingRepository: JobPostingRepository;
  matchResultRepository: MatchResultRepository;
  clock?: () => Date;
  idGenerator?: () => string;
}

/**
 * Orchestrates the Job Matching flow (ARCH-003 §14, ARCH-010 §6):
 * fetch the AUTHENTICATED user's own Career Profile + Career Memory,
 * fetch the requested Job Posting, run the deterministic matching
 * service, attach provenance, persist, and return the result.
 *
 * User isolation is structural, not a post-hoc check: the profile and
 * memory looked up are always keyed by the authenticated userId, never
 * by a client-supplied identifier, so there is no code path through
 * which a caller can trigger a match using another user's data
 * (ARCH-010 §73, SRS-010-SEC-003).
 */
export class MatchJobUseCase {
  private readonly clock: () => Date;
  private readonly idGenerator: () => string;

  constructor(private readonly deps: MatchJobUseCaseDeps) {
    this.clock = deps.clock ?? (() => new Date());
    this.idGenerator = deps.idGenerator ?? randomUUID;
  }

  async execute(userId: string, jobId: string): Promise<StoredMatch> {
    const [profile, memory, job] = await Promise.all([
      this.deps.careerProfileRepository.findByUserId(userId),
      this.deps.careerMemoryRepository.findByUserId(userId),
      this.deps.jobPostingRepository.findById(jobId),
    ]);

    if (!profile) {
      throw new NotFoundError("Career profile not found for authenticated user");
    }
    if (!job) {
      throw new NotFoundError("Job posting not found");
    }

    const computed = computeMatch(profile, memory, job);
    const result: MatchResult = {
      ...computed,
      provenance: {
        profileId: profile.id,
        profileVersion: profile.version,
        profileUpdatedAt: profile.updatedAt,
        // Career memory is optional context; "none" records that the match used the profile alone.
        memoryId: memory?.id ?? "none",
        memoryVersion: memory?.version ?? 0,
        memoryUpdatedAt: memory?.updatedAt ?? profile.updatedAt,
        jobId: job.id,
        jobVersion: job.version,
        jobUpdatedAt: job.updatedAt,
        algorithmVersion: ALGORITHM_VERSION,
        computedAt: this.clock().toISOString(),
      },
    };

    const stored: StoredMatch = {
      ...result,
      id: this.idGenerator(),
      userId,
      jobId: job.id,
      createdAt: result.provenance.computedAt,
    };

    await this.deps.matchResultRepository.save(stored);
    return stored;
  }

  async getById(userId: string, matchId: string): Promise<StoredMatch> {
    const match = await this.deps.matchResultRepository.findById(matchId);
    if (!match || match.userId !== userId) {
      // Same 404 whether the match is missing or owned by another user,
      // so existence of another user's match is never disclosed (IDOR).
      throw new NotFoundError("Match not found");
    }
    return match;
  }
}
