/**
 * Domain types for the User Profile module (ARCH-003 §6.2, SRS-002).
 * User Profile is the sole authoritative owner of this data
 * (SRS-002 §7, SRS-010 §13) — other modules (e.g. Job Matching) read
 * it through an adapter rather than keeping their own copy.
 */

export type EmploymentStatus =
  | "EMPLOYED"
  | "UNEMPLOYED"
  | "ACTIVELY_SEARCHING"
  | "PASSIVELY_SEARCHING"
  | "STUDENT"
  | "SELF_EMPLOYED"
  | "FREELANCER"
  | "OTHER";

export type WorkArrangement = "REMOTE" | "HYBRID" | "ONSITE";
export type EmploymentType = "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "CONTRACT" | "FREELANCE" | "TEMPORARY";
export type SkillCategory =
  | "PROGRAMMING"
  | "FRAMEWORK"
  | "DATABASE"
  | "CLOUD"
  | "DEVOPS"
  | "AI_ML"
  | "COMMUNICATION"
  | "LEADERSHIP"
  | "OTHER";
export type ProfileStatus = "INCOMPLETE" | "COMPLETE";
export type GoalCategory =
  | "CAREER_ADVANCEMENT"
  | "SKILL_DEVELOPMENT"
  | "JOB_SEARCH"
  | "PROMOTION"
  | "CAREER_TRANSITION"
  | "EDUCATION"
  | "CERTIFICATION"
  | "COMPENSATION"
  | "LEADERSHIP";
export type GoalStatus = "PLANNED" | "ACTIVE" | "PAUSED" | "COMPLETED" | "ABANDONED";
export type GoalPriority = "LOW" | "MEDIUM" | "HIGH";

export interface Skill {
  name: string;
  category: SkillCategory | null;
  proficiency: string | null;
  verified: boolean;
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

export interface EmploymentRecord {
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

export interface CertificationRecord {
  id: string;
  name: string;
  issuingOrganization: string | null;
  issueDate: string | null;
  expirationDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
}

export interface CareerGoal {
  id: string;
  description: string;
  category: GoalCategory | null;
  priority: GoalPriority | null;
  status: GoalStatus;
  targetDate: string | null;
}

export interface ProfileLocation {
  country: string | null;
  state: string | null;
  city: string | null;
}

export interface CareerPreferences {
  targetRoles: string[];
  targetIndustries: string[];
  preferredLocations: string[];
  workArrangement: WorkArrangement | null;
  employmentTypes: EmploymentType[];
  salaryPreference: string | null;
  relocationPreference: boolean;
}

export interface UserProfile {
  id: string;
  userId: string;
  displayName: string;
  professionalSummary: string | null;
  currentRole: string | null;
  employmentStatus: EmploymentStatus | null;
  industry: string | null;
  seniority: string | null;
  yearsOfExperience: number | null;
  location: ProfileLocation;
  timezone: string | null;
  skills: Skill[];
  education: EducationRecord[];
  experience: EmploymentRecord[];
  certifications: CertificationRecord[];
  careerGoals: CareerGoal[];
  preferences: CareerPreferences;
  status: ProfileStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export function emptyPreferences(): CareerPreferences {
  return {
    targetRoles: [],
    targetIndustries: [],
    preferredLocations: [],
    workArrangement: null,
    employmentTypes: [],
    salaryPreference: null,
    relocationPreference: false,
  };
}
