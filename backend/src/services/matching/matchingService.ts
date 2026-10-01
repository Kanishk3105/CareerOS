import {
  CareerMemory,
  CareerProfile,
  JobPosting,
  MatchedRequirement,
  MissingRequirement,
  Confidence,
  Recommendation,
} from "../../domain/matching/types";
import { canonicalSkill } from "../resumes/skillVocabulary";

/**
 * Bumped whenever scoring behavior changes so persisted matches stay
 * traceable to the algorithm version that produced them (ARCH-010 §83).
 */
export const ALGORITHM_VERSION = "job-matching-v2";

export interface ComputedMatch {
  score: number;
  matchedRequirements: MatchedRequirement[];
  missingRequirements: MissingRequirement[];
  risks: string[];
  recommendation: Recommendation;
  confidence: Confidence;
}

const WEIGHT_SKILL = 0.55;
const WEIGHT_EXPERIENCE = 0.2;
const WEIGHT_ROLE = 0.15;
const WEIGHT_LOCATION = 0.1;

/** v2: known aliases collapse to one spelling ("Postgres" = "PostgreSQL", "K8s" = "Kubernetes"). */
function normalizeSkill(skill: string): string {
  return (canonicalSkill(skill) ?? skill).trim().toLowerCase();
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.map(normalizeSkill))).sort();
}

/**
 * Pure, deterministic scoring: given the same inputs it always returns
 * the same output. No wall-clock time, randomness, or unordered
 * iteration is allowed to influence the numeric result.
 */
export function computeMatch(
  profile: CareerProfile,
  memory: CareerMemory | null,
  job: JobPosting
): ComputedMatch {
  const profileSkills = new Set(uniqueSorted(profile.skills));
  const requiredSkills = uniqueSorted(job.requiredSkills);
  const preferredSkills = uniqueSorted(job.preferredSkills);

  const requiredMatched = requiredSkills.filter((s) => profileSkills.has(s));
  const requiredMissing = requiredSkills.filter((s) => !profileSkills.has(s));
  const preferredMatched = preferredSkills.filter((s) => profileSkills.has(s));
  const preferredMissing = preferredSkills.filter((s) => !profileSkills.has(s));

  const requiredCoverage =
    requiredSkills.length > 0 ? requiredMatched.length / requiredSkills.length : 1;
  const preferredCoverage =
    preferredSkills.length > 0 ? preferredMatched.length / preferredSkills.length : 1;
  const skillScore = requiredCoverage * 0.7 + preferredCoverage * 0.3;

  let experienceScore = 1;
  if (job.minExperienceYears !== null && job.minExperienceYears > 0) {
    experienceScore =
      profile.experienceYears >= job.minExperienceYears
        ? 1
        : Math.max(0, profile.experienceYears / job.minExperienceYears);
  }

  const normalizedTitle = job.title.trim().toLowerCase();
  // Target roles come from the profile first; career memory the user shared for matching adds to them.
  const targetRoles = Array.from(new Set([...(profile.targetRoles ?? []), ...(memory?.targetRoles ?? [])].map((r) => r.trim().toLowerCase()))).filter(Boolean).sort();
  const roleMatches = targetRoles.some((role) => normalizedTitle.includes(role));
  const roleScore = targetRoles.length === 0 ? 0.6 : roleMatches ? 1 : 0.4;

  const preferredLocations = uniqueSorted(profile.preferredLocations);
  const normalizedJobLocation = job.location.trim().toLowerCase();
  const isRemoteJob = normalizedJobLocation === "remote";
  let locationScore: number;
  if (preferredLocations.length === 0) {
    locationScore = 1;
  } else if (isRemoteJob) {
    locationScore = 1;
  } else if (preferredLocations.includes(normalizedJobLocation)) {
    locationScore = 1;
  } else {
    locationScore = 0.4;
  }
  if (profile.remoteOnly && !isRemoteJob) {
    locationScore = Math.min(locationScore, 0.2);
  }

  const rawScore =
    skillScore * WEIGHT_SKILL +
    experienceScore * WEIGHT_EXPERIENCE +
    roleScore * WEIGHT_ROLE +
    locationScore * WEIGHT_LOCATION;
  const score = Math.round(rawScore * 100);

  const matchedRequirements: MatchedRequirement[] = [
    ...requiredMatched.map((skill) => ({ skill, kind: "REQUIRED" as const })),
    ...preferredMatched.map((skill) => ({ skill, kind: "PREFERRED" as const })),
  ];
  const missingRequirements: MissingRequirement[] = [
    ...requiredMissing.map((skill) => ({ skill, kind: "REQUIRED" as const })),
    ...preferredMissing.map((skill) => ({ skill, kind: "PREFERRED" as const })),
  ];

  const risks: string[] = [];
  if (requiredMissing.length > 0) {
    risks.push(`Missing ${requiredMissing.length} required skill(s): ${requiredMissing.join(", ")}`);
  }
  if (job.minExperienceYears !== null && profile.experienceYears < job.minExperienceYears) {
    risks.push(
      `Experience below stated minimum (${job.minExperienceYears} yrs required, ${profile.experienceYears} yrs held)`
    );
  }
  if (locationScore < 1) {
    risks.push(profile.remoteOnly ? "Job is not remote but candidate requires remote work" : "Job location does not match candidate's preferred locations");
  }
  if (job.status !== "ACTIVE") {
    risks.push(`Job posting status is ${job.status}, not ACTIVE`);
  }

  let recommendation: Recommendation;
  if (score >= 80 && requiredMissing.length === 0) {
    recommendation = "STRONG_MATCH";
  } else if (score >= 60 && requiredMissing.length === 0) {
    recommendation = "MODERATE_MATCH";
  } else if (score >= 60) {
    recommendation = "MODERATE_MATCH";
  } else {
    recommendation = "WEAK_MATCH";
  }

  const hasProfileSkills = profile.skills.length > 0;
  const hasJobRequirements = requiredSkills.length > 0 || preferredSkills.length > 0;
  const hasMemoryContext = targetRoles.length > 0;
  let confidence: Confidence;
  if (hasProfileSkills && hasJobRequirements && hasMemoryContext) {
    confidence = "HIGH";
  } else if (hasProfileSkills && hasJobRequirements) {
    confidence = "MEDIUM";
  } else {
    confidence = "LOW";
  }

  return { score, matchedRequirements, missingRequirements, risks, recommendation, confidence };
}
