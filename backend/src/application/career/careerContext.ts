import { UserProfile } from "../../domain/profile/types";
import { Resume } from "../../domain/resumes/types";
import { SavedAnswer } from "../../domain/apply/types";
import { CareerMemory, CareerProfile, JobPosting } from "../../domain/matching/types";
import { JobApplication } from "../../domain/applications/types";
import { UserRepository, AuditEventRepository } from "../../repositories/auth/types";
import { UserProfileRepository } from "../../repositories/profile/types";
import { ResumeRepository } from "../../repositories/resumes/types";
import { AnswerRepository } from "../../repositories/sqlite/answerRepository";
import { CareerMemoryRepository, CareerProfileRepository, JobPostingRepository, MatchResultRepository } from "../../repositories/types";
import { JobApplicationRepository } from "../../repositories/applications/types";
import { applicationReadiness, profileReadiness, Readiness } from "../../services/readiness/readinessService";
import { buildRecommendations, Recommendations } from "../../services/recommendations/recommendationService";
import { NextAction, nextActions } from "../../services/nextActions/nextActionService";
import { InterviewRepository } from "../../repositories/sqlite/interviewRepository";

/**
 * Everything CareerOS knows about the user, read from the owning modules
 * (profile, resumes, saved answers, shared memory, applications). The
 * profile is the source of truth; the other modules add to it.
 */
export interface CareerContextDeps {
  userRepository: UserRepository;
  userProfileRepository: UserProfileRepository;
  careerProfileRepository: CareerProfileRepository;
  careerMemoryRepository: CareerMemoryRepository;
  resumeRepository: ResumeRepository;
  answerRepository: AnswerRepository;
  jobPostingRepository: JobPostingRepository;
  jobApplicationRepository: JobApplicationRepository;
  matchResultRepository: MatchResultRepository;
  /** Optional: interview preparation links interview-stage applications to practice. */
  interviewRepository?: InterviewRepository;
  auditEventRepository: AuditEventRepository;
  clock: () => Date;
  idGenerator: () => string;
}

export interface CareerContext {
  profile: UserProfile | null;
  accountEmail: string | null;
  resumes: Resume[];
  answers: SavedAnswer[];
  careerProfile: CareerProfile | null;
  memory: CareerMemory | null;
}

export async function loadCareerContext(deps: CareerContextDeps, userId: string): Promise<CareerContext> {
  const [user, profile, resumes, answers, careerProfile, memory] = await Promise.all([
    deps.userRepository.findById(userId),
    deps.userProfileRepository.findByUserId(userId),
    deps.resumeRepository.listByUser(userId),
    deps.answerRepository.listByUser(userId),
    deps.careerProfileRepository.findByUserId(userId),
    deps.careerMemoryRepository.findByUserId(userId),
  ]);
  return { profile, accountEmail: user?.email ?? null, resumes, answers, careerProfile, memory };
}

export function readinessOf(ctx: CareerContext): { profile: Readiness; application: Readiness } {
  const inputs = { profile: ctx.profile, accountEmail: ctx.accountEmail, resumes: ctx.resumes, answers: ctx.answers, memoryTargetRoles: ctx.memory?.targetRoles ?? [] };
  return { profile: profileReadiness(inputs), application: applicationReadiness(inputs) };
}

/** The whole active catalog (the dev catalog is small; ingestion will need paging here). */
export async function activeJobs(deps: CareerContextDeps): Promise<JobPosting[]> {
  const jobs: JobPosting[] = [];
  for (let page = 1; page <= 20; page++) {
    const result = await deps.jobPostingRepository.list({ page, pageSize: 100 });
    jobs.push(...result.items);
    if (jobs.length >= result.total || result.items.length === 0) break;
  }
  return jobs;
}

export function recommendationsFor(ctx: CareerContext, jobs: JobPosting[], applications: JobApplication[]): Recommendations | null {
  if (!ctx.careerProfile) return null;
  return buildRecommendations({ profile: ctx.careerProfile, memory: ctx.memory, jobs, applications, interests: ctx.profile?.interests ?? [] });
}

export class GetReadinessUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string) {
    return readinessOf(await loadCareerContext(this.deps, userId));
  }
}

export class GetRecommendationsUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string): Promise<{ recommendations: Recommendations | null; profileMissing: boolean }> {
    const [ctx, jobs, applications] = await Promise.all([
      loadCareerContext(this.deps, userId),
      activeJobs(this.deps),
      this.deps.jobApplicationRepository.listAllForUser(userId),
    ]);
    return { recommendations: recommendationsFor(ctx, jobs, applications), profileMissing: ctx.careerProfile === null };
  }
}

export class GetNextActionsUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string): Promise<NextAction[]> {
    const [ctx, jobs, applications, openDeadlines] = await Promise.all([
      loadCareerContext(this.deps, userId),
      activeJobs(this.deps),
      this.deps.jobApplicationRepository.listAllForUser(userId),
      this.deps.jobApplicationRepository.listOpenDeadlinesForUser(userId, 50),
    ]);
    const preps = (await this.deps.interviewRepository?.listByUser(userId)) ?? [];
    const readiness = readinessOf(ctx);
    return nextActions({
      now: this.deps.clock(),
      applications,
      openDeadlines,
      resumes: ctx.resumes,
      profileReadiness: readiness.profile,
      applicationReadiness: readiness.application,
      recommendations: recommendationsFor(ctx, jobs, applications),
      preps,
    });
  }
}
