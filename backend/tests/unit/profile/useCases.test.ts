import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteUserProfileRepository } from "../../../src/repositories/sqlite/userProfileRepository";
import { CreateProfileUseCase } from "../../../src/application/profile/createProfileUseCase";
import { GetOwnProfileUseCase } from "../../../src/application/profile/getOwnProfileUseCase";
import { UpdateProfileUseCase } from "../../../src/application/profile/updateProfileUseCase";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/common/errors";
import { ProfileDeps } from "../../../src/application/profile/deps";

describe("Profile use cases", () => {
  let db: Database.Database;
  let deps: ProfileDeps;

  beforeEach(() => {
    db = createDatabase(":memory:");
    let counter = 0;
    deps = {
      userProfileRepository: new SqliteUserProfileRepository(db),
      clock: () => new Date("2026-01-01T00:00:00.000Z"),
      idGenerator: () => `profile-${++counter}`,
    };
  });

  afterEach(() => {
    db.close();
  });

  describe("CreateProfileUseCase", () => {
    it("creates a profile scoped to the given userId", async () => {
      const profile = await new CreateProfileUseCase(deps).execute("user-1", { displayName: "Ada" });
      expect(profile.userId).toBe("user-1");
      expect(profile.displayName).toBe("Ada");
      expect(profile.status).toBe("INCOMPLETE");
    });

    it("rejects creating a second profile for the same user", async () => {
      const useCase = new CreateProfileUseCase(deps);
      await useCase.execute("user-1", { displayName: "Ada" });
      await expect(useCase.execute("user-1", { displayName: "Ada Again" })).rejects.toThrow(ConflictError);
    });

    it("rejects invalid input", async () => {
      await expect(new CreateProfileUseCase(deps).execute("user-1", { displayName: "" })).rejects.toThrow(
        ValidationError
      );
    });

    it("marks the profile COMPLETE once enough sections are filled", async () => {
      const profile = await new CreateProfileUseCase(deps).execute("user-1", {
        displayName: "Ada",
        professionalSummary: "Engineer",
        currentRole: "Backend Engineer",
        skills: [{ name: "Python" }],
        education: [{ institution: "MIT" }],
        careerGoals: [{ description: "Grow" }],
        preferences: { targetRoles: ["Backend Engineer"] },
        location: { country: "USA" },
      });
      expect(profile.status).toBe("COMPLETE");
    });

    it("assigns ids to list items that don't have one", async () => {
      const profile = await new CreateProfileUseCase(deps).execute("user-1", {
        displayName: "Ada",
        education: [{ institution: "MIT" }],
      });
      expect(profile.education[0]!.id).toBeTruthy();
    });
  });

  describe("GetOwnProfileUseCase", () => {
    it("returns the profile with a completeness breakdown", async () => {
      await new CreateProfileUseCase(deps).execute("user-1", { displayName: "Ada" });
      const result = await new GetOwnProfileUseCase(deps).execute("user-1");
      expect(result.profile.displayName).toBe("Ada");
      expect(result.completeness.percentage).toBeGreaterThan(0);
    });

    it("throws NotFoundError when no profile exists for the user", async () => {
      await expect(new GetOwnProfileUseCase(deps).execute("user-1")).rejects.toThrow(NotFoundError);
    });

    it("never returns another user's profile", async () => {
      await new CreateProfileUseCase(deps).execute("user-a", { displayName: "Alice" });
      await new CreateProfileUseCase(deps).execute("user-b", { displayName: "Bob" });

      const resultA = await new GetOwnProfileUseCase(deps).execute("user-a");
      expect(resultA.profile.displayName).toBe("Alice");
      const resultB = await new GetOwnProfileUseCase(deps).execute("user-b");
      expect(resultB.profile.displayName).toBe("Bob");
    });
  });

  describe("UpdateProfileUseCase", () => {
    it("updates only the provided fields, preserving the rest", async () => {
      await new CreateProfileUseCase(deps).execute("user-1", {
        displayName: "Ada",
        skills: [{ name: "Python" }],
      });

      const updated = await new UpdateProfileUseCase(deps).execute("user-1", { currentRole: "Engineer" });
      expect(updated.currentRole).toBe("Engineer");
      expect(updated.displayName).toBe("Ada");
      expect(updated.skills).toEqual([{ name: "Python", category: null, proficiency: null, verified: false }]);
    });

    it("merges nested location fields instead of replacing the whole object", async () => {
      await new CreateProfileUseCase(deps).execute("user-1", {
        displayName: "Ada",
        location: { country: "USA", city: "NYC" },
      });

      const updated = await new UpdateProfileUseCase(deps).execute("user-1", { location: { city: "Boston" } });
      expect(updated.location).toEqual({ country: "USA", state: null, city: "Boston" });
    });

    it("replaces a list field wholesale when that key is sent", async () => {
      await new CreateProfileUseCase(deps).execute("user-1", {
        displayName: "Ada",
        skills: [{ name: "Python" }, { name: "SQL" }],
      });

      const updated = await new UpdateProfileUseCase(deps).execute("user-1", { skills: [{ name: "Go" }] });
      expect(updated.skills.map((s) => s.name)).toEqual(["Go"]);
    });

    it("recomputes status and bumps version on every update", async () => {
      const created = await new CreateProfileUseCase(deps).execute("user-1", { displayName: "Ada" });
      const updated = await new UpdateProfileUseCase(deps).execute("user-1", {
        professionalSummary: "Summary",
        currentRole: "Role",
        skills: [{ name: "Python" }],
        education: [{ institution: "MIT" }],
        careerGoals: [{ description: "Grow" }],
        preferences: { targetRoles: ["Role"] },
        location: { country: "USA" },
      });
      expect(updated.version).toBe(created.version + 1);
      expect(updated.status).toBe("COMPLETE");
    });

    it("throws NotFoundError when updating a profile that doesn't exist yet", async () => {
      await expect(new UpdateProfileUseCase(deps).execute("user-1", { currentRole: "Engineer" })).rejects.toThrow(
        NotFoundError
      );
    });

    it("rejects an invalid update", async () => {
      await new CreateProfileUseCase(deps).execute("user-1", { displayName: "Ada" });
      await expect(
        new UpdateProfileUseCase(deps).execute("user-1", { yearsOfExperience: 999 })
      ).rejects.toThrow(ValidationError);
    });
  });
});
