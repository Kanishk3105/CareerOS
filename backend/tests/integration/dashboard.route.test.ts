import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";

const JWT_SECRET = "dev-secret-change-me-in-production";

function tokenFor(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" });
}

describe("Career Dashboard HTTP API", () => {
  let built: BuiltApp;

  beforeEach(() => {
    built = buildApp(":memory:");
  });

  afterEach(() => {
    built.db.close();
  });

  it("rejects unauthenticated requests", async () => {
    const res = await request(built.app).get("/api/v1/dashboard");
    expect(res.status).toBe(401);
  });

  it("returns an empty-state dashboard with a HIGH-priority action for a brand-new user", async () => {
    const res = await request(built.app).get("/api/v1/dashboard").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(res.status).toBe(200);
    expect(res.body.data.profile.status).toBe("EMPTY");
    expect(res.body.data.actions[0]).toMatchObject({ category: "PROFILE", priority: "HIGH" });
    expect(res.body.data.applications.status).toBe("EMPTY");
    expect(res.body.data.interviews).toMatchObject({ status: "EMPTY", source: "Interview Preparation", data: [] });
  });

  it("aggregates profile, career goals, and recommendations from the real modules over real HTTP", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "Ada", skills: [{ name: "Python" }] });

    await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "CAREER_GOALS", content: "Become a staff engineer" });
    // Job Matching only ever consumes AI_CONTEXT/SHARED memory (never
    // PRIVATE, which is the create default) -- mark one such item so
    // the match below actually has memory to work with.
    await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "JOB_PREFERENCES", content: "Backend Engineer", visibility: "AI_CONTEXT" });

    built.repositories.jobPosting.upsert({
      id: "job-1",
      title: "Backend Engineer",
      company: "Acme",
      location: "Remote",
      employmentType: "full-time",
      requiredSkills: ["Python"],
      preferredSkills: [],
      minExperienceYears: null,
      status: "ACTIVE",
      source: "internal",
      version: 1,
      updatedAt: new Date().toISOString(),
    });
    const matchRes = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(matchRes.status).toBe(200);

    const res = await request(built.app).get("/api/v1/dashboard").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(res.status).toBe(200);
    expect(res.body.data.profile.data.displayName).toBe("Ada");
    expect(res.body.data.careerGoals.data).toHaveLength(1);
    expect(res.body.data.careerGoals.data[0].description).toBe("Become a staff engineer");
    expect(res.body.data.recommendations.data).toHaveLength(1);
    expect(res.body.data.recommendations.data[0].jobId).toBe("job-1");
  });

  it("never mixes data across users", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "Alice" });
    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-b")}`)
      .send({ displayName: "Bob" });

    const dashA = await request(built.app).get("/api/v1/dashboard").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    const dashB = await request(built.app).get("/api/v1/dashboard").set("Authorization", `Bearer ${tokenFor("user-b")}`);

    expect(dashA.body.data.profile.data.displayName).toBe("Alice");
    expect(dashB.body.data.profile.data.displayName).toBe("Bob");
  });

  it("never leaks internal error details", async () => {
    const res = await request(built.app).get("/api/v1/dashboard");
    expect(res.body).not.toHaveProperty("stack");
  });
});
