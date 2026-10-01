import { UserProfileRepository } from "../../repositories/profile/types";
import { MemoryItemRepository } from "../../repositories/memory/types";
import { MatchResultRepository } from "../../repositories/types";
import { JobApplicationRepository } from "../../repositories/applications/types";
import { InterviewRepository } from "../../repositories/sqlite/interviewRepository";
import { calculateCompleteness } from "../../services/profile/completenessService";
import { calculateDashboardActions } from "../../services/dashboard/actionService";
import { computeApplicationAnalytics } from "../../services/applications/analyticsService";
import { deadlineState } from "../../services/applications/deadlines";
import {
  ApplicationSummary,
  CareerGoalSummary,
  DashboardResponse,
  DashboardSection,
  InterviewPrepSummary,
  ProfileSummary,
  RecommendationSummary,
} from "../../domain/dashboard/types";

export interface DashboardDeps {
  userProfileRepository: UserProfileRepository;
  memoryItemRepository: MemoryItemRepository;
  matchResultRepository: MatchResultRepository;
  jobApplicationRepository: JobApplicationRepository;
  /** Optional until every deployment has the Interview Preparation module. */
  interviewRepository?: InterviewRepository;
  clock: () => Date;
}

const RECOMMENDATION_LIMIT = 5;
const UPCOMING_DEADLINE_LIMIT = 5;
const DUE_SOON_WINDOW_MS = 72 * 60 * 60 * 1000;

/**
 * SRS-003: a pure read-side aggregator over data owned elsewhere.
 * Every dependency here is a repository INTERFACE owned by another
 * module (User Profile, Career Memory, Job Matching, Job Application
 * Manager) — the Dashboard never queries another module's table
 * directly and never writes to any of them (SRS-003 §18/§21/§22/§23
 * authoritative-ownership boundaries). Interviews, AI Coaching, and
 * Notifications have no backing module yet, so those sections report
 * NOT_AVAILABLE rather than a fabricated empty state (§28).
 */
export class GetDashboardUseCase {
  constructor(private readonly deps: DashboardDeps) {}

  async execute(userId: string): Promise<DashboardResponse> {
    const now = this.deps.clock();
    const [profileEntity, careerGoalItems, matches, applications] = await Promise.all([
      this.deps.userProfileRepository.findByUserId(userId),
      this.deps.memoryItemRepository.listByUser(userId, { categories: ["CAREER_GOALS"] }),
      this.deps.matchResultRepository.listByUser(userId, RECOMMENDATION_LIMIT),
      this.buildApplicationSummary(userId, now),
    ]);

    const profileSummary: ProfileSummary | null = profileEntity
      ? {
          displayName: profileEntity.displayName,
          currentRole: profileEntity.currentRole,
          status: profileEntity.status,
          completenessPercentage: calculateCompleteness(profileEntity).percentage,
        }
      : null;

    const profile: DashboardSection<ProfileSummary | null> = profileEntity
      ? { status: "OK", source: "User Profile", message: null, data: profileSummary }
      : {
          status: "EMPTY",
          source: "User Profile",
          message: "No profile has been created yet",
          data: null,
        };

    // Goals can be recorded in two places the user owns — structured goals
    // on the profile and free-form goals in Career Memory. The dashboard
    // shows both (read-only), so a goal set on the profile isn't reported
    // as missing. Finished or abandoned profile goals aren't "active".
    const profileGoals: CareerGoalSummary[] = (profileEntity?.careerGoals ?? [])
      .filter((g) => g.status !== "COMPLETED" && g.status !== "ABANDONED")
      .map((g) => ({ id: g.id, description: g.description, priority: g.priority, status: g.status, targetDate: g.targetDate }));
    const careerGoalSummaries: CareerGoalSummary[] = [
      ...profileGoals,
      ...careerGoalItems.map((item) => ({
        id: item.id,
        description: item.content,
        priority: null,
        status: item.status,
        targetDate: null,
      })),
    ];
    const careerGoals: DashboardSection<CareerGoalSummary[]> = {
      status: careerGoalSummaries.length > 0 ? "OK" : "EMPTY",
      source: "User Profile & Career Memory",
      message: careerGoalSummaries.length > 0 ? null : "No active career goals recorded",
      data: careerGoalSummaries,
    };

    const recommendationSummaries: RecommendationSummary[] = matches.map((m) => ({
      matchId: m.id,
      jobId: m.jobId,
      score: m.score,
      recommendation: m.recommendation,
      computedAt: m.provenance.computedAt,
    }));
    const recommendations: DashboardSection<RecommendationSummary[]> = {
      status: recommendationSummaries.length > 0 ? "OK" : "EMPTY",
      source: "Job Recommendation Engine",
      message: recommendationSummaries.length > 0 ? null : "No job matches computed yet",
      data: recommendationSummaries,
    };

    const notAvailable = (source: string): DashboardSection<null> => ({
      status: "NOT_AVAILABLE",
      source,
      message: `${source} is not yet implemented`,
      data: null,
    });

    let interviews: DashboardSection<InterviewPrepSummary[] | null> = notAvailable("Interview Preparation");
    if (this.deps.interviewRepository) {
      const preps = (await this.deps.interviewRepository.listByUser(userId)).filter((p) => p.status === "ACTIVE");
      interviews = {
        status: preps.length ? "OK" : "EMPTY",
        source: "Interview Preparation",
        message: preps.length ? null : "No interview preparation in progress",
        data: preps.map((p) => ({ prepId: p.id, company: p.company, role: p.role, interviewType: p.interviewType, interviewAt: p.interviewAt, applicationId: p.applicationId })),
      };
    }

    const applicationsSection: DashboardSection<ApplicationSummary> = {
      status: applications.total > 0 ? "OK" : "EMPTY",
      source: "Job Application Manager",
      message: applications.total > 0 ? null : "No job applications tracked yet",
      data: applications,
    };

    return {
      profile,
      careerGoals,
      recommendations,
      applications: applicationsSection,
      interviews,
      aiCoaching: notAvailable("AI Career Coach"),
      notifications: notAvailable("Notifications"),
      actions: calculateDashboardActions(profileSummary, careerGoalSummaries, recommendationSummaries, applications),
      generatedAt: now.toISOString(),
    };
  }

  private async buildApplicationSummary(userId: string, now: Date): Promise<ApplicationSummary> {
    const repo = this.deps.jobApplicationRepository;
    const [all, history, upcoming, overdue, dueWithinWindow] = await Promise.all([
      repo.listAllForUser(userId),
      repo.listStatusHistoryForUser(userId),
      repo.listOpenDeadlinesForUser(userId, UPCOMING_DEADLINE_LIMIT),
      repo.countOpenDeadlinesDueBefore(userId, now.toISOString()),
      repo.countOpenDeadlinesDueBefore(userId, new Date(now.getTime() + DUE_SOON_WINDOW_MS).toISOString()),
    ]);
    const analytics = computeApplicationAnalytics(all, history);

    return {
      total: analytics.total,
      active: analytics.active,
      awaitingResponse: analytics.byStatus.APPLIED,
      interviewing: analytics.byStatus.INTERVIEWING,
      openOffers: analytics.byStatus.OFFER,
      rejected: analytics.rejected,
      overdueDeadlines: overdue,
      deadlinesDueSoon: dueWithinWindow - overdue,
      upcomingDeadlines: upcoming.map(({ deadline, companyName, jobTitle }) => ({
        applicationId: deadline.applicationId,
        deadlineId: deadline.id,
        type: deadline.type,
        dueAt: deadline.dueAt,
        state: deadlineState(deadline, now) === "OVERDUE" ? "OVERDUE" : "UPCOMING",
        companyName,
        jobTitle,
      })),
    };
  }
}
