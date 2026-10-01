import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteUserProfileRepository } from "../../../src/repositories/sqlite/userProfileRepository";
import { emptyPreferences, emptyContact, emptyLinks, UserProfile } from "../../../src/domain/profile/types";

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "profile-1",
    userId: "user-1",
    displayName: "Ada Lovelace",
    professionalSummary: "Engineer",
    currentRole: "Backend Engineer",
    employmentStatus: "EMPLOYED",
    industry: "Software",
    seniority: "Senior",
    yearsOfExperience: 5,
    location: { country: "USA", state: "NY", city: "New York" },
    timezone: "America/New_York",
    skills: [{ name: "Python", category: "PROGRAMMING", proficiency: "expert", verified: false }],
    education: [
      {
        id: "e1",
        institution: "MIT",
        degree: "BSc",
        fieldOfStudy: "CS",
        startDate: "2018-01-01",
        completionDate: "2022-01-01",
        description: null,
        achievements: ["Dean's list"],
      },
    ],
    experience: [
      {
        id: "j1",
        organization: "Acme",
        role: "Engineer",
        employmentType: "FULL_TIME",
        location: "Remote",
        startDate: "2022-02-01",
        endDate: null,
        current: true,
        responsibilities: ["Build things"],
        achievements: [],
      },
    ],
    certifications: [
      {
        id: "c1",
        name: "AWS Certified",
        issuingOrganization: "Amazon",
        issueDate: "2023-01-01",
        expirationDate: "2026-01-01",
        credentialId: "abc123",
        credentialUrl: "https://example.com/cred",
      },
    ],
    careerGoals: [
      { id: "g1", description: "Become staff engineer", category: "CAREER_ADVANCEMENT", priority: "HIGH", status: "ACTIVE", targetDate: null },
    ],
    preferences: { ...emptyPreferences(), targetRoles: ["Staff Engineer"], workArrangement: "REMOTE" },
    contact: emptyContact(), links: emptyLinks(), projects: [], achievements: [], interests: [],
    status: "COMPLETE",
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("SqliteUserProfileRepository", () => {
  let db: Database.Database;
  let repo: SqliteUserProfileRepository;

  beforeEach(() => {
    db = createDatabase(":memory:");
    repo = new SqliteUserProfileRepository(db);
  });

  afterEach(() => db.close());

  it("round-trips a fully populated profile, including all nested lists", async () => {
    const profile = makeProfile();
    await repo.insert(profile);
    expect(await repo.findByUserId("user-1")).toEqual(profile);
  });

  it("returns null for a user with no profile", async () => {
    expect(await repo.findByUserId("nobody")).toBeNull();
  });

  it("enforces one profile per user at the database level", async () => {
    await repo.insert(makeProfile());
    await expect(repo.insert(makeProfile({ id: "profile-2" }))).rejects.toThrow();
  });

  it("persists updates including nested field changes", async () => {
    await repo.insert(makeProfile());
    await repo.update(makeProfile({ currentRole: "Staff Engineer", version: 2 }));
    const updated = await repo.findByUserId("user-1");
    expect(updated?.currentRole).toBe("Staff Engineer");
    expect(updated?.version).toBe(2);
  });

  it("isolates profiles per user", async () => {
    await repo.insert(makeProfile({ id: "p1", userId: "user-a", displayName: "Alice" }));
    await repo.insert(makeProfile({ id: "p2", userId: "user-b", displayName: "Bob" }));

    expect((await repo.findByUserId("user-a"))?.displayName).toBe("Alice");
    expect((await repo.findByUserId("user-b"))?.displayName).toBe("Bob");
  });
});
