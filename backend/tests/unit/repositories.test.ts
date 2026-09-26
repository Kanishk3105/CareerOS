import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../src/repositories/sqlite/db";
import { SqliteCareerProfileRepository } from "../../src/repositories/sqlite/careerProfileRepository";
import { SqliteCareerMemoryRepository } from "../../src/repositories/sqlite/careerMemoryRepository";
import { SqliteJobPostingRepository } from "../../src/repositories/sqlite/jobPostingRepository";
import { SqliteMatchResultRepository } from "../../src/repositories/sqlite/matchResultRepository";
import { makeJob, makeMemory, makeProfile } from "../fixtures";
import { seedCareerProfile } from "../seedUserProfile";
import { seedCareerMemory } from "../seedCareerMemory";
import { StoredMatch } from "../../src/domain/matching/types";

describe("SQLite repositories", () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createDatabase(":memory:");
  });

  afterEach(() => {
    db.close();
  });

  it("round-trips a career profile projection from the real user_profiles table", async () => {
    const repo = new SqliteCareerProfileRepository(db);
    const profile = makeProfile();
    await seedCareerProfile(db, profile);

    const found = await repo.findByUserId(profile.userId);
    expect(found).toEqual(profile);
  });

  it("returns null for a career profile that does not exist", async () => {
    const repo = new SqliteCareerProfileRepository(db);
    expect(await repo.findByUserId("nobody")).toBeNull();
  });

  it("isolates career profiles per user", async () => {
    const repo = new SqliteCareerProfileRepository(db);
    await seedCareerProfile(db, makeProfile({ id: "p1", userId: "user-a", skills: ["Go"] }));
    await seedCareerProfile(db, makeProfile({ id: "p2", userId: "user-b", skills: ["Rust"] }));

    const a = await repo.findByUserId("user-a");
    const b = await repo.findByUserId("user-b");
    expect(a?.skills).toEqual(["Go"]);
    expect(b?.skills).toEqual(["Rust"]);
  });

  it("round-trips a career memory projection from the real memory_items table", async () => {
    const repo = new SqliteCareerMemoryRepository(db);
    const memory = makeMemory();
    await seedCareerMemory(db, memory);

    const found = await repo.findByUserId(memory.userId);
    expect(found).toEqual({ ...memory, id: `memory:${memory.userId}` });
  });

  it("round-trips a job posting by id, including a null minExperienceYears", async () => {
    const repo = new SqliteJobPostingRepository(db);
    const job = makeJob({ minExperienceYears: null });
    repo.upsert(job);

    expect(await repo.findById(job.id)).toEqual(job);
  });

  it("saves and retrieves a stored match result", async () => {
    const repo = new SqliteMatchResultRepository(db);
    const match: StoredMatch = {
      id: "match-1",
      userId: "user-1",
      jobId: "job-1",
      score: 88,
      matchedRequirements: [{ skill: "python", kind: "REQUIRED" }],
      missingRequirements: [],
      risks: [],
      recommendation: "STRONG_MATCH",
      confidence: "HIGH",
      provenance: {
        profileId: "profile-1",
        profileVersion: 1,
        profileUpdatedAt: "2026-01-01T00:00:00.000Z",
        memoryId: "memory-1",
        memoryVersion: 1,
        memoryUpdatedAt: "2026-01-01T00:00:00.000Z",
        jobId: "job-1",
        jobVersion: 1,
        jobUpdatedAt: "2026-01-01T00:00:00.000Z",
        algorithmVersion: "job-matching-v1",
        computedAt: "2026-01-01T00:00:00.000Z",
      },
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    await repo.save(match);

    expect(await repo.findById("match-1")).toEqual(match);
  });

  it("returns null for a match result that does not exist", async () => {
    const repo = new SqliteMatchResultRepository(db);
    expect(await repo.findById("missing")).toBeNull();
  });
});
