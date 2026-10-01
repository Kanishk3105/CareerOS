import {
  CareerGoal,
  CertificationRecord,
  EducationRecord,
  EmploymentRecord,
  EmploymentStatus,
  EmploymentType,
  GoalCategory,
  ProjectRecord,
  GoalPriority,
  GoalStatus,
  Skill,
  SkillCategory,
  WorkArrangement,
} from "../../domain/profile/types";

const EMPLOYMENT_STATUSES: EmploymentStatus[] = [
  "EMPLOYED",
  "UNEMPLOYED",
  "ACTIVELY_SEARCHING",
  "PASSIVELY_SEARCHING",
  "STUDENT",
  "SELF_EMPLOYED",
  "FREELANCER",
  "OTHER",
];
const WORK_ARRANGEMENTS: WorkArrangement[] = ["REMOTE", "HYBRID", "ONSITE"];
const EMPLOYMENT_TYPES: EmploymentType[] = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT", "FREELANCE", "TEMPORARY"];
const SKILL_CATEGORIES: SkillCategory[] = [
  "PROGRAMMING",
  "FRAMEWORK",
  "DATABASE",
  "CLOUD",
  "DEVOPS",
  "AI_ML",
  "COMMUNICATION",
  "LEADERSHIP",
  "OTHER",
];
const GOAL_CATEGORIES: GoalCategory[] = [
  "CAREER_ADVANCEMENT",
  "SKILL_DEVELOPMENT",
  "JOB_SEARCH",
  "PROMOTION",
  "CAREER_TRANSITION",
  "EDUCATION",
  "CERTIFICATION",
  "COMPENSATION",
  "LEADERSHIP",
];
const GOAL_STATUSES: GoalStatus[] = ["PLANNED", "ACTIVE", "PAUSED", "COMPLETED", "ABANDONED"];
const GOAL_PRIORITIES: GoalPriority[] = ["LOW", "MEDIUM", "HIGH"];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Digits with the usual separators and an optional leading +; 7–15 digits (E.164 range).
const PHONE_PATTERN = /^\+?[0-9 ()./-]{7,24}$/;

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isValidDate(value: string): boolean {
  return !Number.isNaN(Date.parse(value));
}

/** Partial input shape accepted by create/update requests. */
export interface ProfileInput {
  displayName?: string;
  professionalSummary?: string | null;
  currentRole?: string | null;
  employmentStatus?: string | null;
  industry?: string | null;
  seniority?: string | null;
  yearsOfExperience?: number | null;
  location?: { country?: string | null; state?: string | null; city?: string | null };
  timezone?: string | null;
  skills?: Array<Partial<Skill>>;
  education?: Array<Partial<EducationRecord>>;
  experience?: Array<Partial<EmploymentRecord>>;
  certifications?: Array<Partial<CertificationRecord>>;
  careerGoals?: Array<Partial<CareerGoal>>;
  contact?: { email?: string | null; phone?: string | null };
  links?: { linkedin?: string | null; github?: string | null; portfolio?: string | null; website?: string | null };
  projects?: Array<Partial<ProjectRecord>>;
  achievements?: string[];
  interests?: string[];
  preferences?: {
    targetRoles?: string[];
    targetIndustries?: string[];
    preferredLocations?: string[];
    workArrangement?: string | null;
    employmentTypes?: string[];
    salaryPreference?: string | null;
    relocationPreference?: boolean;
  };
}

/**
 * SRS-002-FR-072..076: required-field, format, length, date, and
 * enumeration validation. Returns every violated rule (not just the
 * first) so the caller can correct everything in one pass.
 */
export function validateProfileInput(input: ProfileInput, opts: { requireDisplayName: boolean }): string[] {
  const problems: string[] = [];

  if (opts.requireDisplayName && !input.displayName?.trim()) {
    problems.push("displayName is required");
  }
  if (input.displayName !== undefined && input.displayName.length > 100) {
    problems.push("displayName must be at most 100 characters");
  }
  if (input.professionalSummary && input.professionalSummary.length > 2000) {
    problems.push("professionalSummary must be at most 2000 characters");
  }
  if (
    input.yearsOfExperience !== undefined &&
    input.yearsOfExperience !== null &&
    (input.yearsOfExperience < 0 || input.yearsOfExperience > 80)
  ) {
    problems.push("yearsOfExperience must be between 0 and 80");
  }
  if (input.employmentStatus && !EMPLOYMENT_STATUSES.includes(input.employmentStatus as EmploymentStatus)) {
    problems.push(`employmentStatus must be one of: ${EMPLOYMENT_STATUSES.join(", ")}`);
  }

  if (input.preferences?.workArrangement && !WORK_ARRANGEMENTS.includes(input.preferences.workArrangement as WorkArrangement)) {
    problems.push(`workArrangement must be one of: ${WORK_ARRANGEMENTS.join(", ")}`);
  }
  for (const type of input.preferences?.employmentTypes ?? []) {
    if (!EMPLOYMENT_TYPES.includes(type as EmploymentType)) {
      problems.push(`employmentTypes must only contain: ${EMPLOYMENT_TYPES.join(", ")}`);
      break;
    }
  }

  if (input.contact?.email && !EMAIL_PATTERN.test(input.contact.email)) {
    problems.push("contact.email is not a valid email address");
  }
  if (input.contact?.phone) {
    const digits = input.contact.phone.replace(/\D/g, "").length;
    if (!PHONE_PATTERN.test(input.contact.phone) || digits < 7 || digits > 15) {
      problems.push("contact.phone is not a valid phone number");
    }
  }
  for (const key of ["linkedin", "github", "portfolio", "website"] as const) {
    const value = input.links?.[key];
    if (value && (!isHttpUrl(value) || value.length > 300)) {
      problems.push(`links.${key} must be an http(s) URL`);
    }
  }
  input.projects?.forEach((project, index) => {
    if (!project.name?.trim()) {
      problems.push(`projects[${index}].name is required`);
    }
    if (project.url && !isHttpUrl(project.url)) {
      problems.push(`projects[${index}].url must be an http(s) URL`);
    }
    for (const field of ["startDate", "endDate"] as const) {
      const value = project[field];
      if (value && !isValidDate(value)) {
        problems.push(`projects[${index}].${field} is not a valid date`);
      }
    }
  });
  for (const [key, list] of [["achievements", input.achievements], ["interests", input.interests]] as const) {
    if (list && (list.length > 50 || list.some((item) => typeof item !== "string" || !item.trim() || item.length > 300))) {
      problems.push(`${key} must be up to 50 non-empty entries of at most 300 characters`);
    }
  }

  input.skills?.forEach((skill, index) => {
    if (!skill.name?.trim()) {
      problems.push(`skills[${index}].name is required`);
    }
    if (skill.category && !SKILL_CATEGORIES.includes(skill.category as SkillCategory)) {
      problems.push(`skills[${index}].category must be one of: ${SKILL_CATEGORIES.join(", ")}`);
    }
  });

  input.education?.forEach((edu, index) => {
    if (!edu.institution?.trim()) {
      problems.push(`education[${index}].institution is required`);
    }
    for (const field of ["startDate", "completionDate"] as const) {
      const value = edu[field];
      if (value && !isValidDate(value)) {
        problems.push(`education[${index}].${field} is not a valid date`);
      }
    }
    if (edu.startDate && edu.completionDate && isValidDate(edu.startDate) && isValidDate(edu.completionDate)) {
      if (Date.parse(edu.startDate) > Date.parse(edu.completionDate)) {
        problems.push(`education[${index}].startDate must not be after completionDate`);
      }
    }
  });

  input.experience?.forEach((job, index) => {
    if (!job.organization?.trim()) {
      problems.push(`experience[${index}].organization is required`);
    }
    if (!job.role?.trim()) {
      problems.push(`experience[${index}].role is required`);
    }
    if (job.employmentType && !EMPLOYMENT_TYPES.includes(job.employmentType as EmploymentType)) {
      problems.push(`experience[${index}].employmentType must be one of: ${EMPLOYMENT_TYPES.join(", ")}`);
    }
    for (const field of ["startDate", "endDate"] as const) {
      const value = job[field];
      if (value && !isValidDate(value)) {
        problems.push(`experience[${index}].${field} is not a valid date`);
      }
    }
    if (!job.current && job.startDate && job.endDate && isValidDate(job.startDate) && isValidDate(job.endDate)) {
      if (Date.parse(job.startDate) > Date.parse(job.endDate)) {
        problems.push(`experience[${index}].startDate must not be after endDate`);
      }
    }
  });

  input.certifications?.forEach((cert, index) => {
    if (!cert.name?.trim()) {
      problems.push(`certifications[${index}].name is required`);
    }
    for (const field of ["issueDate", "expirationDate"] as const) {
      const value = cert[field];
      if (value && !isValidDate(value)) {
        problems.push(`certifications[${index}].${field} is not a valid date`);
      }
    }
    if (
      cert.issueDate &&
      cert.expirationDate &&
      isValidDate(cert.issueDate) &&
      isValidDate(cert.expirationDate) &&
      Date.parse(cert.issueDate) > Date.parse(cert.expirationDate)
    ) {
      problems.push(`certifications[${index}].issueDate must not be after expirationDate`);
    }
  });

  input.careerGoals?.forEach((goal, index) => {
    if (!goal.description?.trim()) {
      problems.push(`careerGoals[${index}].description is required`);
    }
    if (goal.category && !GOAL_CATEGORIES.includes(goal.category as GoalCategory)) {
      problems.push(`careerGoals[${index}].category must be one of: ${GOAL_CATEGORIES.join(", ")}`);
    }
    if (goal.priority && !GOAL_PRIORITIES.includes(goal.priority as GoalPriority)) {
      problems.push(`careerGoals[${index}].priority must be one of: ${GOAL_PRIORITIES.join(", ")}`);
    }
    if (goal.status && !GOAL_STATUSES.includes(goal.status as GoalStatus)) {
      problems.push(`careerGoals[${index}].status must be one of: ${GOAL_STATUSES.join(", ")}`);
    }
    if (goal.targetDate && !isValidDate(goal.targetDate)) {
      problems.push(`careerGoals[${index}].targetDate is not a valid date`);
    }
  });

  return problems;
}
