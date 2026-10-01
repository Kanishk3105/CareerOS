import { UserProfile } from "../../domain/profile/types";
import { Resume } from "../../domain/resumes/types";
import { SavedAnswer } from "../../domain/apply/types";

/**
 * Readiness is a checklist, not a guess: every point is a named check on
 * data the user has (or hasn't) given CareerOS, with the reason it
 * matters and where to fix it. The score is simply checks met / checks.
 */
export interface ReadinessCheck {
  key: string;
  label: string;
  met: boolean;
  /** Why this check matters, in the user's terms. */
  why: string;
  /** What CareerOS has, when met (e.g. "12 skills"). */
  detail: string | null;
  /** Where the user can complete it. */
  fixPath: string;
}

export interface Readiness {
  score: number;
  met: number;
  total: number;
  checks: ReadinessCheck[];
}

export interface ReadinessInputs {
  profile: UserProfile | null;
  accountEmail: string | null;
  resumes: Resume[];
  answers: SavedAnswer[];
  /** Target roles the user shared through career memory (AI_CONTEXT/SHARED). */
  memoryTargetRoles: string[];
}

function summarize(checks: ReadinessCheck[]): Readiness {
  const met = checks.filter((c) => c.met).length;
  return { score: checks.length ? Math.round((met / checks.length) * 100) : 0, met, total: checks.length, checks };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** How well CareerOS can understand the user's career — drives matching and recommendations. */
export function profileReadiness({ profile: p, resumes, memoryTargetRoles }: ReadinessInputs): Readiness {
  const reviewed = resumes.find((r) => r.reviewStatus === "APPLIED");
  const targetRoles = [...(p?.preferences.targetRoles ?? []), ...memoryTargetRoles];
  const links = p ? Object.values(p.links).filter(Boolean).length : 0;
  const checks: ReadinessCheck[] = [
    {
      key: "resume_reviewed",
      label: "Resume uploaded and reviewed",
      met: !!reviewed,
      why: "Your resume is the fastest way to give CareerOS your full history.",
      detail: reviewed ? reviewed.label : resumes.length ? "Uploaded — waiting for your review" : null,
      fixPath: "/app/profile#resume",
    },
    { key: "headline", label: "Current role or headline", met: !!p?.currentRole?.trim(), why: "Anchors how employers and matching read your level.", detail: p?.currentRole ?? null, fixPath: "/app/profile#identity" },
    { key: "summary", label: "Professional summary", met: !!p?.professionalSummary?.trim(), why: "Explains your direction in your own words.", detail: null, fixPath: "/app/profile#identity" },
    {
      key: "skills",
      label: "At least 5 skills",
      met: (p?.skills.length ?? 0) >= 5,
      why: "Skills carry most of the match score (55%).",
      detail: p?.skills.length ? plural(p.skills.length, "skill") : null,
      fixPath: "/app/profile#skills",
    },
    {
      key: "experience",
      label: "Experience or education",
      met: (p?.experience.length ?? 0) + (p?.education.length ?? 0) > 0,
      why: "Shows where your skills come from.",
      detail: p ? [p.experience.length && plural(p.experience.length, "role"), p.education.length && plural(p.education.length, "qualification")].filter(Boolean).join(", ") || null : null,
      fixPath: "/app/profile#experience",
    },
    {
      key: "years",
      label: "Years of experience",
      met: p?.yearsOfExperience !== null && p?.yearsOfExperience !== undefined,
      why: "Postings state a minimum; matching compares it (20% of the score).",
      detail: p?.yearsOfExperience != null ? `${p.yearsOfExperience} years` : null,
      fixPath: "/app/profile#identity",
    },
    {
      key: "target_roles",
      label: "Target roles",
      met: targetRoles.length > 0,
      why: "Tells CareerOS which roles to recommend (15% of the score).",
      detail: targetRoles.length ? targetRoles.slice(0, 3).join(", ") : null,
      fixPath: "/app/profile#direction",
    },
    {
      key: "location_preference",
      label: "Where and how you want to work",
      met: !!p && (p.preferences.preferredLocations.length > 0 || p.preferences.workArrangement !== null),
      why: "Filters out roles you'd never take.",
      detail: p ? [p.preferences.workArrangement?.toLowerCase(), ...p.preferences.preferredLocations].filter(Boolean).join(", ") || null : null,
      fixPath: "/app/profile#direction",
    },
    {
      key: "evidence",
      label: "Projects or achievements",
      met: (p?.projects.length ?? 0) + (p?.achievements.length ?? 0) > 0,
      why: "Proof of impact makes applications stronger.",
      detail: p ? [p.projects.length && plural(p.projects.length, "project"), p.achievements.length && plural(p.achievements.length, "achievement")].filter(Boolean).join(", ") || null : null,
      fixPath: "/app/profile#projects",
    },
    { key: "links", label: "A professional link", met: links > 0, why: "LinkedIn, GitHub or a portfolio lets employers verify your work.", detail: links ? plural(links, "link") : null, fixPath: "/app/profile#links" },
  ];
  return summarize(checks);
}

/** Whether CareerOS has what applications ask for, so Easy Apply needs few or no questions. */
export function applicationReadiness({ profile: p, accountEmail, resumes, answers }: ReadinessInputs): Readiness {
  const primary = resumes.find((r) => r.isPrimary);
  const email = p?.contact.email ?? accountEmail;
  const answered = answers.length;
  const checks: ReadinessCheck[] = [
    { key: "name", label: "Your name", met: !!p?.displayName.trim(), why: "Every application starts with it.", detail: p?.displayName || null, fixPath: "/app/profile#identity" },
    { key: "email", label: "Contact email", met: !!email, why: "Where employers reply.", detail: email, fixPath: "/app/profile#contact" },
    { key: "phone", label: "Phone number", met: !!p?.contact.phone, why: "Most application forms require one.", detail: p?.contact.phone ?? null, fixPath: "/app/profile#contact" },
    {
      key: "location",
      label: "Your location",
      met: !!(p?.location.city || p?.location.country),
      why: "Employers check it against where the role is.",
      detail: p ? [p.location.city, p.location.country].filter(Boolean).join(", ") || null : null,
      fixPath: "/app/profile#contact",
    },
    {
      key: "primary_resume",
      label: "A primary resume",
      met: !!primary && primary.extractionStatus === "EXTRACTED",
      why: "Easy Apply attaches it to every application.",
      detail: primary ? `${primary.label}${primary.extractionStatus !== "EXTRACTED" ? " (text couldn't be read)" : ""}` : null,
      fixPath: "/app/profile#resume",
    },
    { key: "linkedin", label: "LinkedIn or portfolio link", met: !!(p?.links.linkedin || p?.links.portfolio || p?.links.website), why: "Most forms ask for one.", detail: p?.links.linkedin ?? p?.links.portfolio ?? p?.links.website ?? null, fixPath: "/app/profile#links" },
    {
      key: "saved_answers",
      label: "Common questions answered",
      met: answered >= 3,
      why: "Saved answers (notice period, work authorisation…) are reused so you aren't asked twice.",
      detail: answered ? plural(answered, "saved answer") : null,
      fixPath: "/app/memory#answers",
    },
  ];
  return summarize(checks);
}
