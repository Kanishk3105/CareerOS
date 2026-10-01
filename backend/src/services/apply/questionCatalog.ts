import { JobQuestion } from "../../domain/apply/types";
import { UserProfile } from "../../domain/profile/types";

/**
 * Standard questions and, where one exists, the profile field that
 * answers them. A profile value is used only when the question asks for
 * exactly that value — nothing is inferred (a missing phone number is
 * missing, not guessed).
 */
type ProfileSource = (profile: UserProfile) => string | null;

interface CatalogEntry extends Omit<JobQuestion, "required"> {
  fromProfile?: ProfileSource;
}

const yesNo = { type: "YES_NO" as const, options: ["Yes", "No"] };

const CATALOG: CatalogEntry[] = [
  { key: "years_experience", label: "How many years of professional experience do you have?", type: "NUMBER", category: "EXPERIENCE", sensitive: false, reusable: true, fromProfile: (p) => (p.yearsOfExperience !== null ? String(p.yearsOfExperience) : null) },
  { key: "linkedin_url", label: "LinkedIn profile", type: "URL", category: "LINKS", sensitive: false, reusable: true, fromProfile: (p) => p.links.linkedin },
  { key: "github_url", label: "GitHub profile", type: "URL", category: "LINKS", sensitive: false, reusable: true, fromProfile: (p) => p.links.github },
  { key: "portfolio_url", label: "Portfolio or personal website", type: "URL", category: "LINKS", sensitive: false, reusable: true, fromProfile: (p) => p.links.portfolio ?? p.links.website },
  { key: "current_title", label: "Current job title", type: "TEXT", category: "EXPERIENCE", sensitive: false, reusable: true, fromProfile: (p) => p.currentRole },
  { key: "notice_period", label: "What is your notice period?", type: "SELECT", options: ["Available now", "2 weeks", "1 month", "2 months", "3 months or more"], category: "LOGISTICS", sensitive: false, reusable: true },
  { key: "willing_to_relocate", label: "Are you willing to relocate for this role?", ...yesNo, category: "LOGISTICS", sensitive: false, reusable: true },
  { key: "salary_expectation", label: "What are your salary expectations?", type: "TEXT", category: "COMPENSATION", sensitive: true, reusable: true, helpText: "Include currency and period, e.g. “€85,000 per year”." },
  { key: "work_authorization:EU", label: "Are you legally authorized to work in the European Union?", ...yesNo, category: "ELIGIBILITY", sensitive: true, reusable: true },
  { key: "work_authorization:UK", label: "Are you legally authorized to work in the United Kingdom?", ...yesNo, category: "ELIGIBILITY", sensitive: true, reusable: true },
  { key: "work_authorization:CA", label: "Are you legally authorized to work in Canada?", ...yesNo, category: "ELIGIBILITY", sensitive: true, reusable: true },
  { key: "requires_sponsorship:EU", label: "Will you now or in the future require visa sponsorship to work in the EU?", ...yesNo, category: "ELIGIBILITY", sensitive: true, reusable: true },
  { key: "requires_sponsorship:UK", label: "Will you now or in the future require visa sponsorship to work in the UK?", ...yesNo, category: "ELIGIBILITY", sensitive: true, reusable: true },
  { key: "timezone_overlap:CET", label: "Can you work with at least 4 hours of overlap with Central European Time?", ...yesNo, category: "LOGISTICS", sensitive: false, reusable: true },
  { key: "on_call", label: "Are you comfortable joining an on-call rotation?", ...yesNo, category: "LOGISTICS", sensitive: false, reusable: true },
  { key: "gender_identity", label: "Gender identity (voluntary)", type: "SELECT", options: ["Woman", "Man", "Non-binary", "Self-describe", "Prefer not to say"], category: "DEMOGRAPHIC", sensitive: true, reusable: true, helpText: "Optional. Employers use this only for equal-opportunity reporting." },
];

const BY_KEY = new Map(CATALOG.map((q) => [q.key, q]));

/** A question from the catalog, optionally required. Throws on unknown keys so seeds can't drift. */
export function standardQuestion(key: string, required = true): JobQuestion {
  const entry = BY_KEY.get(key);
  if (!entry) throw new Error(`Unknown standard question: ${key}`);
  const { fromProfile: _fromProfile, ...question } = entry;
  return { ...question, required };
}

/** Every standard question, for pre-answering common questions before any application. */
export function listStandardQuestions(): JobQuestion[] {
  return CATALOG.map((q) => standardQuestion(q.key, false));
}

/** True when the profile, not saved answers, is where this question's answer lives. */
export function isProfileAnswered(key: string): boolean {
  return !!BY_KEY.get(key)?.fromProfile;
}

/** The standard question for `key`, or null when it isn't a shared (reusable) question. */
export function findStandardQuestion(key: string): JobQuestion | null {
  return BY_KEY.has(key) ? standardQuestion(key) : null;
}

/** A question about this employer or role, never reused elsewhere. */
export function jobSpecificQuestion(key: string, label: string, options: { type?: JobQuestion["type"]; required?: boolean } = {}): JobQuestion {
  return { key: `job:${key}`, label, type: options.type ?? "LONG_TEXT", required: options.required ?? true, category: "MOTIVATION", sensitive: false, reusable: false };
}

export function profileAnswer(questionKey: string, profile: UserProfile | null): string | null {
  if (!profile) return null;
  const value = BY_KEY.get(questionKey)?.fromProfile?.(profile);
  return value && value.trim() ? value.trim() : null;
}

/** Checks an answer against the question's type. Returns a problem message or null. */
export function validateAnswer(question: JobQuestion, answer: string): string | null {
  if (answer.length > 4000) return `${question.label}: answers must be at most 4000 characters`;
  switch (question.type) {
    case "YES_NO":
    case "SELECT":
      return question.options?.includes(answer) ? null : `${question.label}: choose one of ${question.options?.join(", ")}`;
    case "NUMBER":
      return /^\d{1,3}(\.\d)?$/.test(answer) ? null : `${question.label}: enter a number`;
    case "URL":
      try {
        const url = new URL(answer);
        return url.protocol === "https:" || url.protocol === "http:" ? null : `${question.label}: enter an http(s) link`;
      } catch {
        return `${question.label}: enter an http(s) link`;
      }
    default:
      return answer.trim() ? null : `${question.label}: enter an answer`;
  }
}
