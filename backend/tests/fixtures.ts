import { CareerMemory, CareerProfile, JobPosting } from "../src/domain/matching/types";

export function makeProfile(overrides: Partial<CareerProfile> = {}): CareerProfile {
  return {
    id: "profile-1",
    userId: "user-1",
    skills: ["Python", "Django", "SQL"],
    experienceYears: 3,
    preferredLocations: ["Remote"],
    remoteOnly: false,
    targetRoles: [],
    version: 1,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function makeMemory(overrides: Partial<CareerMemory> = {}): CareerMemory {
  return {
    id: "memory-1",
    userId: "user-1",
    targetRoles: ["Backend Engineer"],
    preferredIndustries: ["Software"],
    careerGoals: ["Grow into a senior backend role"],
    version: 1,
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function makeJob(overrides: Partial<JobPosting> = {}): JobPosting {
  return {
    id: "job-1",
    title: "Backend Engineer",
    company: "Acme Corp",
    location: "Remote",
    employmentType: "full-time",
    requiredSkills: ["Python", "Django", "PostgreSQL"],
    preferredSkills: ["Docker"],
    minExperienceYears: 2,
    status: "ACTIVE",
    source: "internal",
    version: 1,
    updatedAt: "2026-01-01T00:00:00.000Z",
    description: null,
    workArrangement: null,
    questions: [],
    ...overrides,
  };
}
