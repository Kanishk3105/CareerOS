/**
 * Domain types for the Job Matching feature.
 *
 * Career Profile and Career Memory are owned by their own subsystems
 * (ARCH-003 §6.2, §6.9). This module only defines the minimal read
 * shapes Job Matching depends on (ARCH-010 §15, §16).
 */

export interface CareerProfile {
  id: string;
  userId: string;
  skills: string[];
  experienceYears: number;
  preferredLocations: string[];
  remoteOnly: boolean;
  version: number;
  updatedAt: string;
}

export interface CareerMemory {
  id: string;
  userId: string;
  targetRoles: string[];
  preferredIndustries: string[];
  careerGoals: string[];
  version: number;
  updatedAt: string;
}

export type JobStatus = "ACTIVE" | "EXPIRED" | "CLOSED" | "SUSPENDED" | "DUPLICATE";

export interface JobPosting {
  id: string;
  title: string;
  company: string;
  location: string;
  employmentType: string;
  requiredSkills: string[];
  preferredSkills: string[];
  minExperienceYears: number | null;
  status: JobStatus;
  source: string;
  version: number;
  updatedAt: string;
}

export type Recommendation = "STRONG_MATCH" | "MODERATE_MATCH" | "WEAK_MATCH";
export type Confidence = "HIGH" | "MEDIUM" | "LOW";

export interface MatchedRequirement {
  skill: string;
  kind: "REQUIRED" | "PREFERRED";
}

export interface MissingRequirement {
  skill: string;
  kind: "REQUIRED" | "PREFERRED";
}

export interface MatchProvenance {
  profileId: string;
  profileVersion: number;
  profileUpdatedAt: string;
  memoryId: string;
  memoryVersion: number;
  memoryUpdatedAt: string;
  jobId: string;
  jobVersion: number;
  jobUpdatedAt: string;
  algorithmVersion: string;
  computedAt: string;
}

export interface MatchResult {
  score: number;
  matchedRequirements: MatchedRequirement[];
  missingRequirements: MissingRequirement[];
  risks: string[];
  recommendation: Recommendation;
  confidence: Confidence;
  provenance: MatchProvenance;
}

export interface StoredMatch extends MatchResult {
  id: string;
  userId: string;
  jobId: string;
  createdAt: string;
}
