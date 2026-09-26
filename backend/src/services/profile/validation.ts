import {
  CareerGoal,
  CertificationRecord,
  EducationRecord,
  EmploymentRecord,
  EmploymentStatus,
  EmploymentType,
  GoalCategory,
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
