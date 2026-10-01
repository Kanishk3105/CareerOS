import Database from "better-sqlite3";
import { SqliteUserProfileRepository } from "../src/repositories/sqlite/userProfileRepository";
import { UserProfile, emptyContact, emptyLinks, emptyPreferences } from "../src/domain/profile/types";
import { CareerProfile } from "../src/domain/matching/types";

/**
 * Job Matching no longer owns profile data — it reads the real
 * `user_profiles` table through SqliteCareerProfileRepository's
 * read-only projection. Tests that need a "career profile" fixture now
 * seed a real UserProfile row through the User Profile module's own
 * repository instead of a Job-Matching-owned write path (there isn't
 * one anymore, by design).
 */
export async function seedCareerProfile(db: Database.Database, cp: CareerProfile): Promise<void> {
  const repo = new SqliteUserProfileRepository(db);
  const profile: UserProfile = {
    id: cp.id,
    userId: cp.userId,
    displayName: "Seeded Test User",
    professionalSummary: null,
    currentRole: null,
    employmentStatus: null,
    industry: null,
    seniority: null,
    yearsOfExperience: cp.experienceYears,
    location: { country: null, state: null, city: null },
    timezone: null,
    skills: cp.skills.map((name) => ({ name, category: null, proficiency: null, verified: false })),
    education: [],
    experience: [],
    certifications: [],
    careerGoals: [],
    preferences: {
      ...emptyPreferences(),
      preferredLocations: cp.preferredLocations,
      workArrangement: cp.remoteOnly ? "REMOTE" : null,
      targetRoles: cp.targetRoles ?? [],
    },
    contact: emptyContact(),
    links: emptyLinks(),
    projects: [],
    achievements: [],
    interests: [],
    status: "INCOMPLETE",
    version: cp.version,
    createdAt: cp.updatedAt,
    updatedAt: cp.updatedAt,
  };

  const existing = await repo.findByUserId(cp.userId);
  if (existing) {
    await repo.update({ ...profile, id: existing.id });
  } else {
    await repo.insert(profile);
  }
}
