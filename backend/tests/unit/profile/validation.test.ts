import { describe, expect, it } from "vitest";
import { validateProfileInput } from "../../../src/services/profile/validation";

describe("validateProfileInput", () => {
  it("requires displayName on create but not on update", () => {
    expect(validateProfileInput({}, { requireDisplayName: true })).toContain("displayName is required");
    expect(validateProfileInput({}, { requireDisplayName: false })).toEqual([]);
  });

  it("rejects a displayName longer than 100 characters", () => {
    const problems = validateProfileInput({ displayName: "a".repeat(101) }, { requireDisplayName: false });
    expect(problems).toContain("displayName must be at most 100 characters");
  });

  it("rejects a professionalSummary longer than 2000 characters", () => {
    const problems = validateProfileInput(
      { professionalSummary: "a".repeat(2001) },
      { requireDisplayName: false }
    );
    expect(problems).toContain("professionalSummary must be at most 2000 characters");
  });

  it("rejects yearsOfExperience outside 0-80", () => {
    expect(validateProfileInput({ yearsOfExperience: -1 }, { requireDisplayName: false })).toContain(
      "yearsOfExperience must be between 0 and 80"
    );
    expect(validateProfileInput({ yearsOfExperience: 81 }, { requireDisplayName: false })).toContain(
      "yearsOfExperience must be between 0 and 80"
    );
    expect(validateProfileInput({ yearsOfExperience: 40 }, { requireDisplayName: false })).toEqual([]);
  });

  it("rejects an invalid employmentStatus enum value", () => {
    const problems = validateProfileInput({ employmentStatus: "ON_VACATION" }, { requireDisplayName: false });
    expect(problems.some((p) => p.includes("employmentStatus"))).toBe(true);
  });

  it("rejects an invalid workArrangement enum value", () => {
    const problems = validateProfileInput(
      { preferences: { workArrangement: "MOON_BASE" } },
      { requireDisplayName: false }
    );
    expect(problems.some((p) => p.includes("workArrangement"))).toBe(true);
  });

  it("requires a skill name", () => {
    const problems = validateProfileInput({ skills: [{ category: "PROGRAMMING" }] }, { requireDisplayName: false });
    expect(problems).toContain("skills[0].name is required");
  });

  it("rejects an invalid skill category", () => {
    const problems = validateProfileInput(
      { skills: [{ name: "Go", category: "MAGIC" as never }] },
      { requireDisplayName: false }
    );
    expect(problems.some((p) => p.includes("skills[0].category"))).toBe(true);
  });

  it("requires education institution and validates date ordering", () => {
    const problems = validateProfileInput(
      { education: [{ startDate: "2022-01-01", completionDate: "2020-01-01" }] },
      { requireDisplayName: false }
    );
    expect(problems).toContain("education[0].institution is required");
    expect(problems).toContain("education[0].startDate must not be after completionDate");
  });

  it("rejects an unparseable education date", () => {
    const problems = validateProfileInput(
      { education: [{ institution: "MIT", startDate: "not-a-date" }] },
      { requireDisplayName: false }
    );
    expect(problems).toContain("education[0].startDate is not a valid date");
  });

  it("requires experience organization and role, and validates date ordering unless current", () => {
    const problems = validateProfileInput(
      { experience: [{ startDate: "2022-01-01", endDate: "2020-01-01", current: false }] },
      { requireDisplayName: false }
    );
    expect(problems).toContain("experience[0].organization is required");
    expect(problems).toContain("experience[0].role is required");
    expect(problems).toContain("experience[0].startDate must not be after endDate");
  });

  it("does not validate date ordering for a current position even with an endDate present", () => {
    const problems = validateProfileInput(
      {
        experience: [
          { organization: "Acme", role: "Eng", startDate: "2022-01-01", endDate: "2020-01-01", current: true },
        ],
      },
      { requireDisplayName: false }
    );
    expect(problems.some((p) => p.includes("startDate must not be after endDate"))).toBe(false);
  });

  it("validates certification date ordering", () => {
    const problems = validateProfileInput(
      { certifications: [{ name: "AWS", issueDate: "2023-01-01", expirationDate: "2022-01-01" }] },
      { requireDisplayName: false }
    );
    expect(problems).toContain("certifications[0].issueDate must not be after expirationDate");
  });

  it("requires a career goal description and validates enum fields", () => {
    const problems = validateProfileInput(
      { careerGoals: [{ category: "NOT_A_CATEGORY" as never, priority: "URGENT" as never, status: "DONE" as never }] },
      { requireDisplayName: false }
    );
    expect(problems).toContain("careerGoals[0].description is required");
    expect(problems.some((p) => p.includes("category"))).toBe(true);
    expect(problems.some((p) => p.includes("priority"))).toBe(true);
    expect(problems.some((p) => p.includes("status"))).toBe(true);
  });

  it("accepts a fully valid, comprehensive profile input with zero problems", () => {
    const problems = validateProfileInput(
      {
        displayName: "Ada Lovelace",
        professionalSummary: "Engineer",
        yearsOfExperience: 5,
        employmentStatus: "EMPLOYED",
        skills: [{ name: "Python", category: "PROGRAMMING" }],
        education: [{ institution: "MIT", startDate: "2018-01-01", completionDate: "2022-01-01" }],
        experience: [{ organization: "Acme", role: "Engineer", startDate: "2022-02-01", current: true }],
        certifications: [{ name: "AWS", issueDate: "2023-01-01", expirationDate: "2026-01-01" }],
        careerGoals: [{ description: "Become staff engineer", category: "CAREER_ADVANCEMENT", priority: "HIGH", status: "ACTIVE" }],
        preferences: { workArrangement: "REMOTE", employmentTypes: ["FULL_TIME"] },
      },
      { requireDisplayName: true }
    );
    expect(problems).toEqual([]);
  });
});
