/**
 * JSON contracts of the CareerOS backend API as the client sees them.
 * They mirror backend/src/domain/* — kept as a client-side copy rather
 * than a cross-package import so the web app depends only on the HTTP
 * contract (ARCH-002 §49, §52).
 */

export interface Envelope<T, M = Record<string, unknown>> {
  data: T;
  meta: M;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

// --- Auth (SRS-001) ---
/**
 * What the web client receives on login/refresh. The refresh token itself
 * is never exposed to JavaScript: it travels only in an HttpOnly cookie.
 */
export interface AccessGrant {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
}

/** Deliberately minimal on the backend (ARCH-007 §126): no email or name. */
export interface Session {
  authenticated: true;
  userId: string;
  role: string;
  status: string;
  emailVerified: boolean;
}

// --- Profile (SRS-002) ---
export type WorkArrangement = "REMOTE" | "HYBRID" | "ONSITE";
export type EmploymentType = "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "CONTRACT" | "FREELANCE" | "TEMPORARY";

export interface Skill {
  name: string;
  category: string | null;
  proficiency: string | null;
  verified: boolean;
}

export interface UserProfile {
  id: string;
  userId: string;
  displayName: string;
  professionalSummary: string | null;
  currentRole: string | null;
  employmentStatus: string | null;
  industry: string | null;
  seniority: string | null;
  yearsOfExperience: number | null;
  location: { country: string | null; state: string | null; city: string | null };
  timezone: string | null;
  skills: Skill[];
  education: unknown[];
  experience: unknown[];
  certifications: unknown[];
  careerGoals: unknown[];
  preferences: {
    targetRoles: string[];
    targetIndustries: string[];
    preferredLocations: string[];
    workArrangement: WorkArrangement | null;
    employmentTypes: EmploymentType[];
    salaryPreference: string | null;
    relocationPreference: boolean;
  };
  status: "INCOMPLETE" | "COMPLETE";
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Completeness {
  percentage: number;
  missingSections: string[];
}

// --- Career Memory (SRS-009) ---
export type MemoryCategory =
  | "CAREER_GOALS"
  | "SKILLS"
  | "TECHNOLOGIES"
  | "EXPERIENCE"
  | "EDUCATION"
  | "ACHIEVEMENTS"
  | "PREFERENCES"
  | "JOB_PREFERENCES"
  | "INTERVIEW_HISTORY"
  | "CAREER_INTERESTS"
  | "PROFESSIONAL_OBJECTIVES"
  | "CAREER_DECISIONS"
  | "LEARNING_OBJECTIVES"
  | "USER_PROVIDED_FACT";
export type MemoryVisibility = "PRIVATE" | "AI_CONTEXT" | "SHARED";

export interface MemoryItem {
  id: string;
  userId: string;
  category: MemoryCategory;
  content: string;
  provenance: { sourceSubsystem: string | null; sourceRecordId: string | null; sourceTimestamp: string | null; createdBy: string };
  confidence: "LOW" | "MEDIUM" | "HIGH";
  visibility: MemoryVisibility;
  status: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

// --- Job Application Manager (SRS-005) ---
export type ApplicationStatus =
  | "PLANNED"
  | "DRAFT"
  | "APPLIED"
  | "SCREENING"
  | "INTERVIEWING"
  | "OFFER"
  | "ACCEPTED"
  | "REJECTED"
  | "WITHDRAWN"
  | "ARCHIVED";
export type ApplicationPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface ApplicationContact {
  name: string;
  role: string | null;
  organization: string | null;
  email: string | null;
  phone: string | null;
  profileUrl: string | null;
  notes: string | null;
}

export interface JobApplication {
  id: string;
  userId: string;
  companyName: string | null;
  companyWebsite: string | null;
  industry: string | null;
  jobTitle: string | null;
  jobDescription: string | null;
  jobLocation: string | null;
  employmentType: EmploymentType | null;
  workArrangement: WorkArrangement | null;
  salary: { min: number | null; max: number | null; currency: string | null };
  jobUrl: string | null;
  jobPostingId: string | null;
  sourceMatchId: string | null;
  origin: "MANUAL" | "JOB_POSTING" | "RECOMMENDATION";
  source: string | null;
  status: ApplicationStatus;
  archivedFromStatus: ApplicationStatus | null;
  priority: ApplicationPriority;
  tags: string[];
  notes: string | null;
  contacts: ApplicationContact[];
  documents: Array<{ type: string; referenceId: string | null; versionId: string | null; url: string | null; label: string | null }>;
  appliedAt: string | null;
  lastActivityAt: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StatusChange {
  id: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  source: string;
  note: string | null;
  changedAt: string;
}

export type ActivityType =
  | "APPLICATION_SUBMITTED"
  | "RECRUITER_CONTACTED"
  | "RECRUITER_RESPONSE"
  | "PHONE_SCREEN"
  | "TECHNICAL_ASSESSMENT"
  | "BEHAVIORAL_ASSESSMENT"
  | "INTERVIEW_SCHEDULED"
  | "INTERVIEW_COMPLETED"
  | "FOLLOW_UP_SENT"
  | "OFFER_RECEIVED"
  | "OFFER_ACCEPTED"
  | "OFFER_DECLINED"
  | "REJECTION_RECEIVED"
  | "WITHDRAWAL"
  | "OTHER";

export interface ApplicationActivity {
  id: string;
  type: ActivityType;
  occurredAt: string;
  notes: string | null;
  contactName: string | null;
  createdAt: string;
}

export type DeadlineType = "SUBMISSION" | "ASSESSMENT" | "INTERVIEW" | "OFFER_RESPONSE" | "RESPONSE" | "FOLLOW_UP" | "OTHER";
export type DeadlineState = "UPCOMING" | "OVERDUE" | "COMPLETED";

export interface ApplicationDeadline {
  id: string;
  applicationId: string;
  type: DeadlineType;
  dueAt: string;
  notes: string | null;
  contactName: string | null;
  completedAt: string | null;
  state: DeadlineState;
}

export interface ApplicationDetail {
  application: JobApplication;
  statusHistory: StatusChange[];
  activities: ApplicationActivity[];
  deadlines: ApplicationDeadline[];
  allowedNextStatuses: ApplicationStatus[];
}

export interface ApplicationAnalytics {
  total: number;
  active: number;
  archived: number;
  byStatus: Record<ApplicationStatus, number>;
  submitted: number;
  responded: number;
  interviewed: number;
  offers: number;
  accepted: number;
  rejected: number;
  withdrawn: number;
  rates: { response: number | null; interview: number | null; offer: number | null };
}

// --- Dashboard (SRS-003) ---
export type SectionStatus = "OK" | "EMPTY" | "NOT_AVAILABLE";

export interface DashboardSection<T> {
  status: SectionStatus;
  source: string;
  message: string | null;
  data: T;
}

export interface UpcomingDeadlineSummary {
  applicationId: string;
  deadlineId: string;
  type: DeadlineType;
  dueAt: string;
  state: "UPCOMING" | "OVERDUE";
  companyName: string | null;
  jobTitle: string | null;
}

export interface ApplicationSummary {
  total: number;
  active: number;
  awaitingResponse: number;
  interviewing: number;
  openOffers: number;
  rejected: number;
  overdueDeadlines: number;
  deadlinesDueSoon: number;
  upcomingDeadlines: UpcomingDeadlineSummary[];
}

export interface DashboardAction {
  category: string;
  message: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
}

export interface Dashboard {
  profile: DashboardSection<{ displayName: string; currentRole: string | null; status: string; completenessPercentage: number } | null>;
  careerGoals: DashboardSection<Array<{ id: string; description: string; status: string }>>;
  recommendations: DashboardSection<Array<{ matchId: string; jobId: string; score: number; recommendation: string; computedAt: string }>>;
  applications: DashboardSection<ApplicationSummary>;
  interviews: DashboardSection<null>;
  aiCoaching: DashboardSection<null>;
  notifications: DashboardSection<null>;
  actions: DashboardAction[];
  generatedAt: string;
}

// --- Job catalog & matching (SRS-010) ---
export interface JobPosting {
  id: string;
  title: string;
  company: string;
  location: string;
  employmentType: string;
  requiredSkills: string[];
  preferredSkills: string[];
  minExperienceYears: number | null;
  status: "ACTIVE" | "EXPIRED" | "CLOSED" | "SUSPENDED" | "DUPLICATE";
  source: string;
  version: number;
  updatedAt: string;
}

export interface JobMatch {
  id: string;
  userId: string;
  jobId: string;
  score: number;
  matchedRequirements: Array<{ skill: string; kind: "REQUIRED" | "PREFERRED" }>;
  missingRequirements: Array<{ skill: string; kind: "REQUIRED" | "PREFERRED" }>;
  risks: string[];
  recommendation: "STRONG_MATCH" | "MODERATE_MATCH" | "WEAK_MATCH";
  confidence: "HIGH" | "MEDIUM" | "LOW";
  provenance: { algorithmVersion: string; computedAt: string; profileVersion: number; jobVersion: number };
  createdAt: string;
}

export interface MatchSummary extends JobMatch {
  job: { title: string; company: string; location: string; status: string } | null;
}

// --- Activity trail (audit log, the user's own) ---
export interface ActivityEntry {
  id: string;
  eventType: string;
  outcome: "success" | "failure";
  metadata: Record<string, unknown>;
  createdAt: string;
}
