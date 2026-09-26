import { UserProfile } from "../../domain/profile/types";

export interface CompletenessResult {
  percentage: number;
  missingSections: string[];
}

interface Weighted {
  label: string;
  weight: number;
  isPresent: (p: UserProfile) => boolean;
}

/**
 * SRS-002-FR-078..082: a transparent, deterministic checklist rather
 * than an opaque score — every point is traceable to a named section
 * so the API can explain what's missing (FR-082).
 */
const SECTIONS: Weighted[] = [
  { label: "displayName", weight: 15, isPresent: (p) => p.displayName.trim().length > 0 },
  { label: "professionalSummary", weight: 10, isPresent: (p) => !!p.professionalSummary?.trim() },
  { label: "currentRole", weight: 10, isPresent: (p) => !!p.currentRole?.trim() },
  { label: "skills", weight: 15, isPresent: (p) => p.skills.length > 0 },
  { label: "educationOrExperience", weight: 20, isPresent: (p) => p.education.length > 0 || p.experience.length > 0 },
  { label: "careerGoals", weight: 10, isPresent: (p) => p.careerGoals.length > 0 },
  { label: "targetRoles", weight: 10, isPresent: (p) => p.preferences.targetRoles.length > 0 },
  { label: "location", weight: 10, isPresent: (p) => !!p.location.country },
];

export const COMPLETE_THRESHOLD_PERCENTAGE = 60;

export function calculateCompleteness(profile: UserProfile): CompletenessResult {
  let percentage = 0;
  const missingSections: string[] = [];
  for (const section of SECTIONS) {
    if (section.isPresent(profile)) {
      percentage += section.weight;
    } else {
      missingSections.push(section.label);
    }
  }
  return { percentage, missingSections };
}
