import { describe, expect, it } from "vitest";
import { calculateCompleteness } from "../../../src/services/profile/completenessService";
import { emptyPreferences, emptyContact, emptyLinks, UserProfile } from "../../../src/domain/profile/types";

function emptyProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "p1",
    userId: "u1",
    displayName: "",
    professionalSummary: null,
    currentRole: null,
    employmentStatus: null,
    industry: null,
    seniority: null,
    yearsOfExperience: null,
    location: { country: null, state: null, city: null },
    timezone: null,
    skills: [],
    education: [],
    experience: [],
    certifications: [],
    careerGoals: [],
    preferences: emptyPreferences(),
    contact: emptyContact(), links: emptyLinks(), projects: [], achievements: [], interests: [],
    status: "INCOMPLETE",
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("calculateCompleteness", () => {
  it("scores an entirely empty profile at 0 with every section missing", () => {
    const result = calculateCompleteness(emptyProfile());
    expect(result.percentage).toBe(0);
    expect(result.missingSections).toEqual([
      "displayName",
      "professionalSummary",
      "currentRole",
      "skills",
      "educationOrExperience",
      "careerGoals",
      "targetRoles",
      "location",
    ]);
  });

  it("scores a fully filled-out profile at 100 with nothing missing", () => {
    const result = calculateCompleteness(
      emptyProfile({
        displayName: "Ada",
        professionalSummary: "Engineer",
        currentRole: "Backend Engineer",
        skills: [{ name: "Python", category: null, proficiency: null, verified: false }],
        education: [
          {
            id: "e1",
            institution: "MIT",
            degree: null,
            fieldOfStudy: null,
            startDate: null,
            completionDate: null,
            description: null,
            achievements: [],
          },
        ],
        careerGoals: [{ id: "g1", description: "Grow", category: null, priority: null, status: "ACTIVE", targetDate: null }],
        preferences: { ...emptyPreferences(), targetRoles: ["Backend Engineer"] },
        location: { country: "USA", state: null, city: null },
      })
    );
    expect(result.percentage).toBe(100);
    expect(result.missingSections).toEqual([]);
  });

  it("counts experience as satisfying the education-or-experience section on its own", () => {
    const result = calculateCompleteness(
      emptyProfile({
        experience: [
          {
            id: "j1",
            organization: "Acme",
            role: "Engineer",
            employmentType: null,
            location: null,
            startDate: null,
            endDate: null,
            current: true,
            responsibilities: [],
            achievements: [],
          },
        ],
      })
    );
    expect(result.missingSections).not.toContain("educationOrExperience");
  });

  it("is deterministic for identical input", () => {
    const profile = emptyProfile({ displayName: "Ada" });
    expect(calculateCompleteness(profile)).toEqual(calculateCompleteness(profile));
  });

  it("treats a whitespace-only displayName as missing", () => {
    const result = calculateCompleteness(emptyProfile({ displayName: "   " }));
    expect(result.missingSections).toContain("displayName");
  });
});
