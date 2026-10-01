/**
 * Easy Apply and application-question memory.
 *
 * Postings list the questions an application asks. Questions with a
 * shared `key` mean the same thing everywhere (e.g.
 * "work_authorization:EU"), so an answer the user saved once can be
 * reused for the next employer that asks the same question — and only
 * that question: authorisation for the EU is never reused for the US.
 */

export type QuestionType = "TEXT" | "LONG_TEXT" | "YES_NO" | "SELECT" | "NUMBER" | "URL";

export type QuestionCategory = "ELIGIBILITY" | "COMPENSATION" | "LOGISTICS" | "EXPERIENCE" | "LINKS" | "MOTIVATION" | "DEMOGRAPHIC";

export interface JobQuestion {
  key: string;
  label: string;
  type: QuestionType;
  options?: string[];
  required: boolean;
  category: QuestionCategory;
  /**
   * Legal declarations, compensation and demographic questions. Even when
   * CareerOS knows the answer, the user confirms it for every application.
   */
  sensitive: boolean;
  /** False for questions about this employer ("Why us?"): never reused. */
  reusable: boolean;
  helpText?: string;
}

export interface SavedAnswer {
  id: string;
  userId: string;
  questionKey: string;
  label: string;
  answer: string;
  category: QuestionCategory;
  sensitive: boolean;
  useCount: number;
  lastUsedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type AnswerSource = "PROFILE" | "SAVED_ANSWER";

/** Where the delivery of a submitted application went. */
export type SubmissionChannel =
  /** The posting lives in CareerOS's own catalog, which accepts applications directly. */
  "CAREEROS_CATALOG";

export interface SubmissionSnapshot {
  applicant: {
    name: string;
    email: string;
    phone: string | null;
    location: string | null;
    links: Record<string, string>;
  };
  resume: { id: string; label: string; fileName: string; version: number };
  answers: Array<{ key: string; label: string; answer: string; source: AnswerSource | "ENTERED" }>;
  job: { id: string; title: string; company: string; location: string; version: number };
}

export interface ApplicationSubmission {
  id: string;
  userId: string;
  applicationId: string;
  jobPostingId: string;
  resumeId: string;
  channel: SubmissionChannel;
  snapshot: SubmissionSnapshot;
  idempotencyKey: string;
  createdAt: string;
}
