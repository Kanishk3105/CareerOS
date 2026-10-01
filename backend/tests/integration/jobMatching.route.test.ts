import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { makeJob, makeMemory, makeProfile } from "../fixtures";
import { seedCareerProfile } from "../seedUserProfile";
import { seedCareerMemory } from "../seedCareerMemory";

const JWT_SECRET = "dev-secret-change-me-in-production";

function tokenFor(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" });
}

describe("Job Matching HTTP API", () => {
  let built: BuiltApp;

  beforeEach(async () => {
    built = buildApp(":memory:");
    await seedCareerProfile(built.db, makeProfile({ userId: "user-a" }));
    await seedCareerMemory(built.db, makeMemory({ userId: "user-a" }));
    built.repositories.jobPosting.upsert(makeJob({ id: "job-1" }));
  });

  afterEach(() => {
    built.db.close();
  });

  it("returns 401 when no token is supplied", async () => {
    const res = await request(built.app).post("/api/v1/jobs/job-1/match");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 401 for a malformed token", async () => {
    const res = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", "Bearer not-a-real-token");
    expect(res.status).toBe(401);
  });

  it("computes a match over real HTTP for an authenticated user and returns score/matched/missing/risks/recommendation/confidence", async () => {
    const res = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      score: expect.any(Number),
      matchedRequirements: expect.any(Array),
      missingRequirements: expect.any(Array),
      risks: expect.any(Array),
      recommendation: expect.stringMatching(/STRONG_MATCH|MODERATE_MATCH|WEAK_MATCH/),
      confidence: expect.stringMatching(/HIGH|MEDIUM|LOW/),
    });
    expect(res.body.data.provenance).toMatchObject({
      profileId: expect.any(String),
      memoryId: expect.any(String),
      jobId: "job-1",
      algorithmVersion: "job-matching-v2",
    });
  });

  it("returns 404 when the job does not exist", async () => {
    const res = await request(built.app)
      .post("/api/v1/jobs/does-not-exist/match")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(res.status).toBe(404);
  });

  it("returns 404 when the authenticated user has no career profile yet", async () => {
    const res = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", `Bearer ${tokenFor("user-without-profile")}`);
    expect(res.status).toBe(404);
  });

  it("enforces user isolation: two users matching the same job get their own results, never each other's", async () => {
    await seedCareerProfile(built.db, makeProfile({ id: "profile-b", userId: "user-b", skills: ["Rust"] }));
    await seedCareerMemory(built.db, makeMemory({ id: "memory-b", userId: "user-b" }));

    const resA = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    const resB = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", `Bearer ${tokenFor("user-b")}`);

    expect(resA.body.data.provenance.profileId).toBe("profile-1");
    expect(resB.body.data.provenance.profileId).toBe("profile-b");
    expect(resA.body.data.id).not.toBe(resB.body.data.id);
  });

  it("prevents one user from reading another user's stored match by id (IDOR)", async () => {
    const created = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    const matchId = created.body.data.id;

    const ownRead = await request(built.app)
      .get(`/api/v1/matches/${matchId}`)
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(ownRead.status).toBe(200);

    const otherRead = await request(built.app)
      .get(`/api/v1/matches/${matchId}`)
      .set("Authorization", `Bearer ${tokenFor("user-b")}`);
    expect(otherRead.status).toBe(404);
  });

  it("never leaks internal error details in error responses", async () => {
    const res = await request(built.app).post("/api/v1/jobs/job-1/match");
    expect(res.body).not.toHaveProperty("stack");
    expect(JSON.stringify(res.body)).not.toMatch(/node_modules|\.ts:\d+/);
  });
});
