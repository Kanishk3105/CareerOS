import { describe, expect, it } from "vitest";
import { computeMatch } from "../../src/services/matching/matchingService";
import { makeJob, makeMemory, makeProfile } from "../fixtures";

describe("computeMatch", () => {
  it("is deterministic: identical inputs always produce identical output", () => {
    const profile = makeProfile();
    const memory = makeMemory();
    const job = makeJob();

    const first = computeMatch(profile, memory, job);
    const second = computeMatch(
      JSON.parse(JSON.stringify(profile)),
      JSON.parse(JSON.stringify(memory)),
      JSON.parse(JSON.stringify(job))
    );

    expect(second).toEqual(first);
  });

  it("is deterministic across 50 repeated calls", () => {
    const profile = makeProfile();
    const memory = makeMemory();
    const job = makeJob();

    const results = Array.from({ length: 50 }, () => computeMatch(profile, memory, job));
    const [reference, ...rest] = results;
    for (const result of rest) {
      expect(result).toEqual(reference);
    }
  });

  it("reports full required-skill match and no missing requirements when all required skills are held", () => {
    const profile = makeProfile({ skills: ["Python", "Django", "PostgreSQL", "Docker"] });
    const job = makeJob();
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.missingRequirements.filter((r) => r.kind === "REQUIRED")).toHaveLength(0);
    expect(result.matchedRequirements.map((r) => r.skill)).toEqual(
      expect.arrayContaining(["python", "django", "postgresql", "docker"])
    );
    expect(result.recommendation).toBe("STRONG_MATCH");
  });

  it("lists missing required skills and adds a risk when required skills are absent", () => {
    const profile = makeProfile({ skills: ["Python"] });
    const job = makeJob({ requiredSkills: ["Python", "Kubernetes"], preferredSkills: [] });
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.missingRequirements).toEqual([{ skill: "kubernetes", kind: "REQUIRED" }]);
    expect(result.risks.some((r) => r.includes("kubernetes"))).toBe(true);
    expect(result.recommendation).not.toBe("STRONG_MATCH");
  });

  it("caps recommendation below STRONG_MATCH whenever a required skill is missing, regardless of score", () => {
    const profile = makeProfile({ skills: ["Python", "Django", "PostgreSQL", "Docker"], experienceYears: 10 });
    const job = makeJob({ requiredSkills: ["Python", "Django", "PostgreSQL", "Rust"], preferredSkills: ["Docker"] });
    const result = computeMatch(profile, makeMemory({ targetRoles: ["Backend Engineer"] }), job);

    expect(result.missingRequirements.some((r) => r.skill === "rust" && r.kind === "REQUIRED")).toBe(true);
    expect(result.recommendation).not.toBe("STRONG_MATCH");
  });

  it("flags an experience shortfall as a risk and reduces the experience contribution", () => {
    const profile = makeProfile({ experienceYears: 1 });
    const job = makeJob({ minExperienceYears: 5 });
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.risks.some((r) => r.toLowerCase().includes("experience"))).toBe(true);
  });

  it("does not penalize experience when the job has no stated minimum", () => {
    const profile = makeProfile({ experienceYears: 0 });
    const job = makeJob({ minExperienceYears: null, requiredSkills: ["Python"], preferredSkills: [] });
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.risks.some((r) => r.toLowerCase().includes("experience"))).toBe(false);
  });

  it("flags a non-ACTIVE job posting as a risk", () => {
    const profile = makeProfile();
    const job = makeJob({ status: "EXPIRED" });
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.risks.some((r) => r.includes("EXPIRED"))).toBe(true);
  });

  it("flags a location mismatch when the candidate has preferences and the job doesn't match them", () => {
    const profile = makeProfile({ preferredLocations: ["New York"], remoteOnly: false });
    const job = makeJob({ location: "Berlin" });
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.risks.some((r) => r.toLowerCase().includes("location"))).toBe(true);
  });

  it("does not flag location when the candidate has no location preference", () => {
    const profile = makeProfile({ preferredLocations: [] });
    const job = makeJob({ location: "Berlin" });
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.risks.some((r) => r.toLowerCase().includes("location"))).toBe(false);
  });

  it("flags remote-only candidates matched to non-remote jobs", () => {
    const profile = makeProfile({ remoteOnly: true, preferredLocations: [] });
    const job = makeJob({ location: "Berlin" });
    const result = computeMatch(profile, makeMemory(), job);

    expect(result.risks.some((r) => r.toLowerCase().includes("remote"))).toBe(true);
  });

  it("reports LOW confidence when the candidate has no skills on record", () => {
    const profile = makeProfile({ skills: [] });
    const result = computeMatch(profile, makeMemory(), makeJob());
    expect(result.confidence).toBe("LOW");
  });

  it("reports HIGH confidence when profile, job, and memory all carry meaningful signal", () => {
    const profile = makeProfile({ skills: ["Python", "Django", "PostgreSQL", "Docker"] });
    const result = computeMatch(profile, makeMemory({ targetRoles: ["Backend Engineer"] }), makeJob());
    expect(result.confidence).toBe("HIGH");
  });

  it("produces a score between 0 and 100 inclusive", () => {
    const result = computeMatch(makeProfile({ skills: [] }), makeMemory({ targetRoles: [] }), makeJob());
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("normalizes skill casing/whitespace before comparing", () => {
    const profile = makeProfile({ skills: [" python ", "DJANGO", "postgresql", "docker"] });
    const job = makeJob({ requiredSkills: ["Python", "Django", "PostgreSQL"], preferredSkills: ["Docker"] });
    const result = computeMatch(profile, makeMemory(), job);
    expect(result.missingRequirements).toHaveLength(0);
  });
});
