import {
  ApplicationActivity,
  ApplicationDeadline,
  ApplicationPriority,
  ApplicationStatus,
  JobApplication,
  StatusChange,
} from "../../domain/applications/types";
import { EmploymentType, WorkArrangement } from "../../domain/profile/types";
import { ApplicationSubmission } from "../../domain/apply/types";

export type ApplicationSortField = "createdAt" | "updatedAt" | "lastActivityAt" | "appliedAt" | "company" | "status" | "priority" | "nextDeadline";
export type SortOrder = "asc" | "desc";

export interface ApplicationListQuery {
  search?: string | undefined;
  statuses?: ApplicationStatus[] | undefined;
  priorities?: ApplicationPriority[] | undefined;
  tag?: string | undefined;
  company?: string | undefined;
  employmentType?: EmploymentType | undefined;
  workArrangement?: WorkArrangement | undefined;
  appliedFrom?: string | undefined;
  appliedTo?: string | undefined;
  /** Archived applications are outside the active workflow (SRS-005 §5.11) and hidden unless asked for. */
  includeArchived?: boolean | undefined;
  sort: ApplicationSortField;
  order: SortOrder;
  page: number;
  pageSize: number;
}

export interface ApplicationListResult {
  items: JobApplication[];
  total: number;
}

export interface DuplicateCriteria {
  jobPostingId: string | null;
  normalizedCompany: string | null;
  normalizedTitle: string | null;
}

export interface UpcomingDeadline {
  deadline: ApplicationDeadline;
  companyName: string | null;
  jobTitle: string | null;
}

/**
 * One repository for the application aggregate (ARCH-003 §15). Every
 * method that touches more than one row runs in a single transaction
 * so a failure never leaves a half-applied change behind (SRS-005
 * §26.2, §26.3). Methods taking `expectedVersion` return false instead
 * of writing when another update got there first.
 */
export interface JobApplicationRepository {
  create(application: JobApplication, initialStatus: StatusChange): Promise<void>;
  findById(applicationId: string): Promise<JobApplication | null>;
  update(application: JobApplication, expectedVersion: number): Promise<boolean>;
  changeStatus(application: JobApplication, expectedVersion: number, change: StatusChange): Promise<boolean>;
  list(userId: string, query: ApplicationListQuery): Promise<ApplicationListResult>;
  findActiveDuplicate(userId: string, criteria: DuplicateCriteria): Promise<JobApplication | null>;

  /**
   * Easy Apply: records a submission in one transaction — inserts the
   * application (`expectedVersion` null) or updates the saved one, appends
   * the status change, and stores the submission snapshot. Returns false
   * (writing nothing) when the saved application changed concurrently.
   * Throws a ConflictError-able unique violation for a reused idempotency key.
   */
  submit(params: { application: JobApplication; expectedVersion: number | null; statusChange: StatusChange; submission: ApplicationSubmission }): Promise<boolean>;
  findSubmissionByIdempotencyKey(userId: string, idempotencyKey: string): Promise<ApplicationSubmission | null>;
  listSubmissions(applicationId: string): Promise<ApplicationSubmission[]>;

  listStatusHistory(applicationId: string): Promise<StatusChange[]>;
  listStatusHistoryForUser(userId: string): Promise<StatusChange[]>;
  listAllForUser(userId: string): Promise<JobApplication[]>;

  addActivity(activity: ApplicationActivity): Promise<void>;
  listActivities(applicationId: string): Promise<ApplicationActivity[]>;

  addDeadline(deadline: ApplicationDeadline): Promise<void>;
  findDeadline(deadlineId: string): Promise<ApplicationDeadline | null>;
  findOpenDeadline(applicationId: string, type: ApplicationDeadline["type"], dueAt: string): Promise<ApplicationDeadline | null>;
  /** `completionActivity`, when given, is inserted in the same transaction (SRS-005 §13.3). */
  updateDeadline(deadline: ApplicationDeadline, completionActivity: ApplicationActivity | null): Promise<void>;
  listDeadlines(applicationId: string): Promise<ApplicationDeadline[]>;
  /** Open deadlines across the user's live, non-archived applications, soonest first. */
  listOpenDeadlinesForUser(userId: string, limit: number): Promise<UpcomingDeadline[]>;
  /** Open deadlines (same scope as above) due strictly before `before`. */
  countOpenDeadlinesDueBefore(userId: string, before: string): Promise<number>;
}
