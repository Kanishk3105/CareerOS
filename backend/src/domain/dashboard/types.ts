/**
 * Domain types for the Career Dashboard module (SRS-003).
 *
 * The Dashboard is a pure aggregation/presentation layer — it owns no
 * career data of its own (SRS-003 §18, §21, §22, §23: "SHALL NOT
 * become the authoritative owner"). Every section below is explicitly
 * labeled with the module that actually owns the data, and sections
 * whose source module doesn't exist yet in this backend are marked
 * NOT_AVAILABLE rather than faked as empty (SRS-003 §28).
 */

export type SectionStatus = "OK" | "EMPTY" | "NOT_AVAILABLE";

export interface DashboardSection<T> {
  status: SectionStatus;
  source: string;
  message: string | null;
  data: T;
}

export interface ProfileSummary {
  displayName: string;
  currentRole: string | null;
  status: string;
  completenessPercentage: number;
}

export interface CareerGoalSummary {
  id: string;
  description: string;
  priority: string | null;
  status: string;
  targetDate: string | null;
}

export interface RecommendationSummary {
  matchId: string;
  jobId: string;
  score: number;
  recommendation: string;
  computedAt: string;
}

export interface UpcomingDeadlineSummary {
  applicationId: string;
  deadlineId: string;
  type: string;
  dueAt: string;
  state: "UPCOMING" | "OVERDUE";
  companyName: string | null;
  jobTitle: string | null;
}

/** SRS-003 §18, sourced from the Job Application Manager (SRS-005 §4.4). */
export interface ApplicationSummary {
  total: number;
  active: number;
  /** Submitted and not yet heard back (currently APPLIED). */
  awaitingResponse: number;
  interviewing: number;
  /** Offers received and not yet accepted or declined. */
  openOffers: number;
  rejected: number;
  overdueDeadlines: number;
  /** Open deadlines due in the next 72 hours that are not yet overdue. */
  deadlinesDueSoon: number;
  /** Soonest open deadlines first, overdue ones included. */
  upcomingDeadlines: UpcomingDeadlineSummary[];
}

export type DashboardActionCategory = "PROFILE" | "CAREER_GOALS" | "JOB_MATCHING" | "APPLICATIONS";

export interface DashboardAction {
  category: DashboardActionCategory;
  message: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
}

/** Upcoming interview preparation (SRS-006 §36), owned by Interview Preparation. */
export interface InterviewPrepSummary {
  prepId: string;
  company: string;
  role: string;
  interviewType: string;
  interviewAt: string | null;
  applicationId: string | null;
}

export interface DashboardResponse {
  profile: DashboardSection<ProfileSummary | null>;
  careerGoals: DashboardSection<CareerGoalSummary[]>;
  recommendations: DashboardSection<RecommendationSummary[]>;
  applications: DashboardSection<ApplicationSummary>;
  interviews: DashboardSection<InterviewPrepSummary[] | null>;
  aiCoaching: DashboardSection<null>;
  notifications: DashboardSection<null>;
  actions: DashboardAction[];
  generatedAt: string;
}
