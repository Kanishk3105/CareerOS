/**
 * Interview Preparation (SRS-006). Owns preparation plans, practice
 * questions, practice attempts and mock interviews. Company, role and
 * dates come from the Job Application Manager (when linked); skills,
 * experience and projects from the User Profile — consumed, never copied
 * back (SRS-006 §23, §32–§34).
 *
 * No AI service is connected. Everything here is deterministic and says
 * where it came from: system-provided questions, questions grounded in
 * the user's own profile, the posting's listed skills, or the user.
 */

export type InterviewType = "BEHAVIORAL" | "TECHNICAL" | "CODING" | "SYSTEM_DESIGN" | "SCREENING" | "MANAGERIAL" | "MIXED";

export const INTERVIEW_TYPES: InterviewType[] = ["BEHAVIORAL", "TECHNICAL", "CODING", "SYSTEM_DESIGN", "SCREENING", "MANAGERIAL", "MIXED"];

export type PrepStatus = "ACTIVE" | "COMPLETED";

/** Where a topic or question came from (SRS-006 §8, §12: distinguishable sources). */
export type ContentSource = "JOB_POSTING" | "PROFILE" | "INTERVIEW_TYPE" | "COMPANY" | "SYSTEM" | "USER";

export type TopicKind = "SKILL" | "BEHAVIORAL" | "EXPERIENCE" | "COMPANY" | "SYSTEM_DESIGN" | "CODING" | "MANAGEMENT" | "SCREENING" | "OWN";

export interface PrepTopic {
  key: string;
  kind: TopicKind;
  title: string;
  /** Why this topic is in the plan, in the user's terms. */
  reason: string;
  source: ContentSource;
  /** For skill topics: whether the skill is on the user's profile. */
  inProfile?: boolean;
}

export interface InterviewPrep {
  id: string;
  userId: string;
  applicationId: string | null;
  jobPostingId: string | null;
  company: string;
  role: string;
  interviewType: InterviewType;
  interviewAt: string | null;
  notes: string | null;
  status: PrepStatus;
  topics: PrepTopic[];
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface PrepQuestion {
  id: string;
  prepId: string;
  userId: string;
  topicKey: string;
  text: string;
  source: ContentSource;
  /** Extra guidance shown with the question (e.g. "CareerOS has no verified information about this company"). */
  hint: string | null;
  hidden: boolean;
  position: number;
  createdAt: string;
}

export type CheckStatus = "GOOD" | "IMPROVE" | "INFO";

export interface FeedbackCheck {
  key: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

/** Rule-based structure check. It looks for the parts strong answers usually have; it can't judge correctness. */
export interface AnswerFeedback {
  method: string;
  words: number;
  /** At ~150 spoken words per minute. */
  estimatedSeconds: number;
  checks: FeedbackCheck[];
}

export interface PracticeAttempt {
  id: string;
  prepId: string;
  questionId: string;
  userId: string;
  mockId: string | null;
  answer: string;
  durationSeconds: number | null;
  /** The user's own rating, 1 (not ready) to 5 (ready). */
  confidence: number | null;
  feedback: AnswerFeedback;
  createdAt: string;
}

export type MockStatus = "IN_PROGRESS" | "COMPLETED" | "ABANDONED";

export interface MockInterview {
  id: string;
  prepId: string;
  userId: string;
  questionIds: string[];
  secondsPerQuestion: number;
  status: MockStatus;
  startedAt: string;
  completedAt: string | null;
}
