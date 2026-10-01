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
  contact: { email: string | null; phone: string | null };
  links: { linkedin: string | null; github: string | null; portfolio: string | null; website: string | null };
  projects: ProjectRecord[];
  achievements: string[];
  interests: string[];
  status: "INCOMPLETE" | "COMPLETE";
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  role: string | null;
  description: string | null;
  url: string | null;
  technologies: string[];
  startDate: string | null;
  endDate: string | null;
}

export interface ExperienceRecord {
  id: string;
  organization: string;
  role: string;
  employmentType: EmploymentType | null;
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
  responsibilities: string[];
  achievements: string[];
}

export interface EducationRecord {
  id: string;
  institution: string;
  degree: string | null;
  fieldOfStudy: string | null;
  startDate: string | null;
  completionDate: string | null;
  description: string | null;
  achievements: string[];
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
  interviews: DashboardSection<Array<{ prepId: string; company: string; role: string; interviewType: string; interviewAt: string | null; applicationId: string | null }> | null>;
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
  description: string | null;
  workArrangement: WorkArrangement | null;
  questions: JobQuestion[];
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

// --- Resumes ---
export interface Evidence {
  evidence: string;
}
export interface ExtractedValue<T = string> extends Evidence {
  value: T;
}
export interface ExtractedExperience extends Evidence {
  role: string | null;
  organization: string | null;
  startDate: string | null;
  endDate: string | null;
  current: boolean;
  bullets: string[];
  uncertain: boolean;
}
export interface ExtractedEducation extends Evidence {
  institution: string | null;
  degree: string | null;
  fieldOfStudy: string | null;
  startDate: string | null;
  completionDate: string | null;
}
export interface ExtractedProject extends Evidence {
  name: string;
  description: string | null;
  url: string | null;
  technologies: string[];
}
export interface ResumeExtraction {
  parserVersion: string;
  name: ExtractedValue | null;
  headline: ExtractedValue | null;
  email: ExtractedValue | null;
  phone: ExtractedValue | null;
  location: ExtractedValue | null;
  links: { linkedin: ExtractedValue | null; github: ExtractedValue | null; portfolio: ExtractedValue | null };
  summary: ExtractedValue | null;
  skills: ExtractedValue[];
  experience: ExtractedExperience[];
  education: ExtractedEducation[];
  projects: ExtractedProject[];
  certifications: ExtractedValue[];
  achievements: ExtractedValue[];
  yearsOfExperience: number | null;
  sectionsFound: string[];
  warnings: string[];
}
export interface Resume {
  id: string;
  label: string;
  fileName: string;
  fileType: "PDF" | "DOCX" | "TXT";
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  isPrimary: boolean;
  extractionStatus: "EXTRACTED" | "NO_TEXT" | "FAILED";
  extraction: ResumeExtraction | null;
  reviewStatus: "PENDING" | "APPLIED";
  appliedToProfileAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  usedByCount: number;
}
export interface ResumeUsage {
  applicationId: string;
  companyName: string | null;
  jobTitle: string | null;
  status: ApplicationStatus;
  appliedAt: string | null;
}
export interface ResumeDetail {
  resume: Resume;
  text: string | null;
  usedBy: ResumeUsage[];
}

// --- Readiness, recommendations, next actions ---
export interface ReadinessCheck {
  key: string;
  label: string;
  met: boolean;
  why: string;
  detail: string | null;
  fixPath: string;
}
export interface Readiness {
  score: number;
  met: number;
  total: number;
  checks: ReadinessCheck[];
}
export type RecommendationSection = "HIGH_ALIGNMENT" | "GOOD_FIT" | "STRETCH" | "SKILL_BUILDING" | "SAVED" | "APPLIED";
export interface RecommendedJob {
  job: { id: string; title: string; company: string; location: string; employmentType: string; workArrangement: string | null; minExperienceYears: number | null; updatedAt: string };
  score: number;
  recommendation: JobMatch["recommendation"];
  matchedRequirements: JobMatch["matchedRequirements"];
  missingRequirements: JobMatch["missingRequirements"];
  reasons: string[];
  gaps: string[];
  section: RecommendationSection;
  roleAligned: boolean;
  belowLevel: boolean;
  application: { id: string; status: ApplicationStatus } | null;
}
export interface Recommendations {
  top: RecommendedJob[];
  sections: Array<{ key: RecommendationSection; items: RecommendedJob[] }>;
  direction: { role: string; alignedRoles: number; totalAligned: number; averageScore: number; strongestSkills: string[]; evidence: string[] } | null;
  skillGaps: Array<{ skill: string; roles: number; companies: string[] }>;
  basis: { jobsConsidered: number; belowThreshold: number; targetRoles: string[]; skills: number; hasMemory: boolean };
}
export interface NextAction {
  id: string;
  kind: string;
  title: string;
  reason: string;
  cta: string;
  href: string;
  priority: number;
}

// --- Easy Apply & saved answers ---
export type QuestionType = "TEXT" | "LONG_TEXT" | "YES_NO" | "SELECT" | "NUMBER" | "URL";
export interface JobQuestion {
  key: string;
  label: string;
  type: QuestionType;
  options?: string[];
  required: boolean;
  category: "ELIGIBILITY" | "COMPENSATION" | "LOGISTICS" | "EXPERIENCE" | "LINKS" | "MOTIVATION" | "DEMOGRAPHIC";
  sensitive: boolean;
  reusable: boolean;
  helpText?: string;
}
export interface PreparedQuestion extends JobQuestion {
  answer: string | null;
  source: "PROFILE" | "SAVED_ANSWER" | null;
  status: "KNOWN" | "CONFIRM" | "MISSING" | "OPTIONAL";
  savedAt: string | null;
}
export interface PreparedField {
  value: string | null;
  source: "PROFILE" | "ACCOUNT" | null;
}
export interface EasyApplyPreparation {
  job: JobPosting;
  existingApplication: { id: string; status: ApplicationStatus } | null;
  alreadySubmitted: boolean;
  applicant: { name: PreparedField; email: PreparedField; phone: PreparedField; location: PreparedField; links: Record<string, string> };
  resumes: Resume[];
  defaultResumeId: string | null;
  questions: PreparedQuestion[];
  match: { score: number; recommendation: JobMatch["recommendation"] } | null;
  readiness: { ready: boolean; blockers: string[]; known: number; toConfirm: number; toAnswer: number };
  channel: { key: "CAREEROS_CATALOG"; developmentData: boolean };
}
export interface ApplicationSubmission {
  id: string;
  applicationId: string;
  jobPostingId: string;
  resumeId: string;
  channel: "CAREEROS_CATALOG";
  snapshot: {
    applicant: { name: string; email: string; phone: string | null; location: string | null; links: Record<string, string> };
    resume: { id: string; label: string; fileName: string; version: number };
    answers: Array<{ key: string; label: string; answer: string; source: "PROFILE" | "SAVED_ANSWER" | "ENTERED" }>;
    job: { id: string; title: string; company: string; location: string; version: number };
  };
  createdAt: string;
}
export interface SubmitResult {
  application: JobApplication;
  submission: ApplicationSubmission;
  replayed: boolean;
  savedAnswers: string[];
}
export interface SavedAnswer {
  id: string;
  questionKey: string;
  label: string;
  answer: string;
  category: JobQuestion["category"];
  sensitive: boolean;
  useCount: number;
  lastUsedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

// --- Agents ---
export type AgentKey = "JOB_DISCOVERY" | "MATCHING" | "APPLICATION" | "PROFILE" | "RESUME" | "SKILL_GAP" | "CAREER_STRATEGY";
export type AgentState = "READY" | "RUNNING" | "COMPLETED" | "FAILED" | "NEEDS_APPROVAL";
export interface AgentRun {
  id: string;
  agent: AgentKey;
  trigger: "USER" | "AUTO" | "EVENT";
  status: Exclude<AgentState, "READY">;
  startedAt: string;
  finishedAt: string | null;
  summary: string | null;
  details: Record<string, unknown>;
  error: string | null;
}
export interface Agent {
  key: AgentKey;
  name: string;
  purpose: string;
  autonomous: string[];
  needsApproval: string[];
  state: AgentState;
  waitingFor: string | null;
  lastRun: AgentRun | null;
  pendingApprovals: number;
}
export interface AgentApproval {
  id: string;
  runId: string;
  agent: AgentKey;
  kind: "SAVE_ROLE";
  subjectKey: string;
  title: string;
  why: string[];
  what: string[];
  needs: string[];
  payload: Record<string, unknown>;
  status: "PENDING" | "APPROVED" | "REJECTED";
  result: Record<string, unknown> | null;
  createdAt: string;
  decidedAt: string | null;
}

// --- Interview preparation (SRS-006) ---
export type InterviewType = "BEHAVIORAL" | "TECHNICAL" | "CODING" | "SYSTEM_DESIGN" | "SCREENING" | "MANAGERIAL" | "MIXED";
export type ContentSource = "JOB_POSTING" | "PROFILE" | "INTERVIEW_TYPE" | "COMPANY" | "SYSTEM" | "USER";
export type TopicKind = "SKILL" | "BEHAVIORAL" | "EXPERIENCE" | "COMPANY" | "SYSTEM_DESIGN" | "CODING" | "MANAGEMENT" | "SCREENING" | "OWN";
export interface InterviewPrep {
  id: string;
  applicationId: string | null;
  jobPostingId: string | null;
  company: string;
  role: string;
  interviewType: InterviewType;
  interviewAt: string | null;
  notes: string | null;
  status: "ACTIVE" | "COMPLETED";
  topics: PrepTopic[];
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface PrepTopic {
  key: string;
  kind: TopicKind;
  title: string;
  reason: string;
  source: ContentSource;
  inProfile?: boolean;
}
export interface PrepTopicProgress extends PrepTopic {
  questions: number;
  practised: number;
  bestConfidence: number | null;
}
export interface PrepQuestion {
  id: string;
  topicKey: string;
  text: string;
  source: ContentSource;
  hint: string | null;
  hidden: boolean;
  position: number;
  attempts: number;
  latestConfidence: number | null;
}
export interface FeedbackCheck {
  key: string;
  label: string;
  status: "GOOD" | "IMPROVE" | "INFO";
  detail: string;
}
export interface PracticeAttempt {
  id: string;
  questionId: string;
  mockId: string | null;
  answer: string;
  durationSeconds: number | null;
  confidence: number | null;
  feedback: { method: string; words: number; estimatedSeconds: number; checks: FeedbackCheck[] };
  createdAt: string;
}
export interface MockInterview {
  id: string;
  questionIds: string[];
  secondsPerQuestion: number;
  status: "IN_PROGRESS" | "COMPLETED" | "ABANDONED";
  startedAt: string;
  completedAt: string | null;
  answered: number;
}
export interface PrepDetail {
  prep: InterviewPrep;
  topics: PrepTopicProgress[];
  questions: PrepQuestion[];
  attempts: PracticeAttempt[];
  mocks: MockInterview[];
  readiness: Readiness;
  application: { id: string; status: string; exists: boolean } | null;
}
export interface PrepSummary extends InterviewPrep {
  readiness: { met: number; total: number };
  questionsAnswered: number;
}
