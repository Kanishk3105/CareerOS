import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/repositories/sqlite/db";
import { SqliteCareerProfileRepository } from "../../src/repositories/sqlite/careerProfileRepository";
import { SqliteCareerMemoryRepository } from "../../src/repositories/sqlite/careerMemoryRepository";
import { SqliteJobPostingRepository } from "../../src/repositories/sqlite/jobPostingRepository";
import { SqliteMatchResultRepository } from "../../src/repositories/sqlite/matchResultRepository";
import { MatchJobUseCase } from "../../src/application/matching/matchJobUseCase";
import { NotFoundError } from "../../src/common/errors";
import { makeJob, makeMemory, makeProfile } from "../fixtures";
import { seedCareerProfile } from "../seedUserProfile";
import { seedCareerMemory } from "../seedCareerMemory";

describe("MatchJobUseCase", () => {
  let db: Database.Database;
  let profiles: SqliteCareerProfileRepository;
  let memories: SqliteCareerMemoryRepository;
  let jobs: SqliteJobPostingRepository;
  let matches: SqliteMatchResultRepository;
  let useCase: MatchJobUseCase;

  beforeEach(() => {
    db = createDatabase(":memory:");
    profiles = new SqliteCareerProfileRepository(db);
    memories = new SqliteCareerMemoryRepository(db);
    jobs = new SqliteJobPostingRepository(db);
    matches = new SqliteMatchResultRepository(db);
    useCase = new MatchJobUseCase({
      careerProfileRepository: profiles,
      careerMemoryRepository: memories,
      jobPostingRepository: jobs,
      matchResultRepository: matches,
      clock: () => new Date("2026-06-15T12:00:00.000Z"),
      idGenerator: (() => {
        let n = 0;
        return () => `match-${++n}`;
      })(),
    });
  });

  afterEach(() => {
    db.close();
  });

  it("computes and persists a match, attaching full provenance", async () => {
    await seedCareerProfile(db, makeProfile({ userId: "user-1" }));
    await seedCareerMemory(db, makeMemory({ userId: "user-1" }));
    jobs.upsert(makeJob({ id: "job-1" }));

    const result = await useCase.execute("user-1", "job-1");

    expect(result.id).toBe("match-1");
    expect(result.userId).toBe("user-1");
    expect(result.jobId).toBe("job-1");
    expect(result.provenance).toMatchObject({
      profileId: "profile-1",
      profileVersion: 1,
      memoryId: "memory:user-1",
      memoryVersion: 1,
      jobId: "job-1",
      jobVersion: 1,
      algorithmVersion: "job-matching-v2",
      computedAt: "2026-06-15T12:00:00.000Z",
    });

    const persisted = await matches.findById("match-1");
    expect(persisted).toEqual(result);
  });

  it("uses only the authenticated user's own profile and memory, never a client-supplied identity", async () => {
    await seedCareerProfile(db, makeProfile({ id: "profile-a", userId: "user-a", skills: ["Go"] }));
    await seedCareerMemory(db, makeMemory({ id: "memory-a", userId: "user-a", targetRoles: ["DevOps"] }));
    await seedCareerProfile(db, makeProfile({ id: "profile-b", userId: "user-b", skills: ["Rust"] }));
    await seedCareerMemory(db, makeMemory({ id: "memory-b", userId: "user-b", targetRoles: ["Rust Engineer"] }));
    jobs.upsert(makeJob({ id: "job-1", requiredSkills: ["Go"], preferredSkills: [] }));

    const resultA = await useCase.execute("user-a", "job-1");
    const resultB = await useCase.execute("user-b", "job-1");

    expect(resultA.provenance.profileId).toBe("profile-a");
    expect(resultB.provenance.profileId).toBe("profile-b");
    expect(resultA.userId).toBe("user-a");
    expect(resultB.userId).toBe("user-b");
    // user-a has the required skill, user-b does not: results must diverge.
    expect(resultA.missingRequirements).toHaveLength(0);
    expect(resultB.missingRequirements.length).toBeGreaterThan(0);
  });

  it("throws NotFoundError when the authenticated user has no career profile", async () => {
    await seedCareerMemory(db, makeMemory({ userId: "user-1" }));
    jobs.upsert(makeJob({ id: "job-1" }));

    await expect(useCase.execute("user-1", "job-1")).rejects.toThrow(NotFoundError);
  });

  it("matches from the profile alone when the user has shared no career memory", async () => {
    await seedCareerProfile(db, makeProfile({ userId: "user-1" }));
    jobs.upsert(makeJob({ id: "job-1" }));

    const match = await useCase.execute("user-1", "job-1");
    expect(match.provenance).toMatchObject({ memoryId: "none", memoryVersion: 0 });
  });

  it("throws NotFoundError for an unknown job id", async () => {
    await seedCareerProfile(db, makeProfile({ userId: "user-1" }));
    await seedCareerMemory(db, makeMemory({ userId: "user-1" }));

    await expect(useCase.execute("user-1", "does-not-exist")).rejects.toThrow(NotFoundError);
  });

  it("returns a previously computed match only to the user who owns it (getById)", async () => {
    await seedCareerProfile(db, makeProfile({ userId: "user-a" }));
    await seedCareerMemory(db, makeMemory({ userId: "user-a" }));
    jobs.upsert(makeJob({ id: "job-1" }));
    const created = await useCase.execute("user-a", "job-1");

    const ownFetch = await useCase.getById("user-a", created.id);
    expect(ownFetch.id).toBe(created.id);

    await expect(useCase.getById("user-b", created.id)).rejects.toThrow(NotFoundError);
  });

  it("returns NotFoundError (not a different error) for a match id that never existed", async () => {
    await expect(useCase.getById("user-1", "never-existed")).rejects.toThrow(NotFoundError);
  });
});
