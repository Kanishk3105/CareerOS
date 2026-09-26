import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { seedCareerMemory } from "../seedCareerMemory";

const JWT_SECRET = "dev-secret-change-me-in-production";

function tokenFor(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" });
}

describe("Profile HTTP API", () => {
  let built: BuiltApp;

  beforeEach(() => {
    built = buildApp(":memory:");
  });

  afterEach(() => {
    built.db.close();
  });

  it("rejects unauthenticated requests on every route", async () => {
    expect((await request(built.app).post("/api/v1/profile").send({ displayName: "Ada" })).status).toBe(401);
    expect((await request(built.app).get("/api/v1/profile")).status).toBe(401);
    expect((await request(built.app).patch("/api/v1/profile").send({})).status).toBe(401);
  });

  it("creates a profile for the authenticated user over real HTTP", async () => {
    const res = await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "Ada Lovelace", skills: [{ name: "Python" }] });

    expect(res.status).toBe(201);
    expect(res.body.data.userId).toBe("user-a");
    expect(res.body.data.displayName).toBe("Ada Lovelace");
  });

  it("rejects creating a profile with invalid input", async () => {
    const res = await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "", yearsOfExperience: 999 });
    expect(res.status).toBe(422);
  });

  it("rejects creating a second profile for the same user", async () => {
    const create = () =>
      request(built.app)
        .post("/api/v1/profile")
        .set("Authorization", `Bearer ${tokenFor("user-a")}`)
        .send({ displayName: "Ada" });
    await create();
    const res = await create();
    expect(res.status).toBe(409);
  });

  it("returns 404 getting a profile that doesn't exist yet", async () => {
    const res = await request(built.app).get("/api/v1/profile").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(res.status).toBe(404);
  });

  it("gets the own profile with a completeness breakdown", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "Ada" });

    const res = await request(built.app).get("/api/v1/profile").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(res.status).toBe(200);
    expect(res.body.data.displayName).toBe("Ada");
    expect(res.body.meta.completeness.percentage).toBeGreaterThan(0);
  });

  it("updates only provided fields over real HTTP, preserving the rest", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "Ada", skills: [{ name: "Python" }] });

    const res = await request(built.app)
      .patch("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ currentRole: "Engineer" });

    expect(res.status).toBe(200);
    expect(res.body.data.currentRole).toBe("Engineer");
    expect(res.body.data.displayName).toBe("Ada");
    expect(res.body.data.skills).toHaveLength(1);
  });

  it("enforces strict per-user isolation: user B never sees or affects user A's profile", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "Alice" });

    // user-b has no profile of their own — they get 404, never Alice's data.
    const getRes = await request(built.app).get("/api/v1/profile").set("Authorization", `Bearer ${tokenFor("user-b")}`);
    expect(getRes.status).toBe(404);

    const patchRes = await request(built.app)
      .patch("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-b")}`)
      .send({ displayName: "Hijacked" });
    expect(patchRes.status).toBe(404);

    // Alice's profile is untouched.
    const aliceRes = await request(built.app).get("/api/v1/profile").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(aliceRes.body.data.displayName).toBe("Alice");
  });

  it("feeds Job Matching from the same authoritative profile created here", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({
        displayName: "Ada",
        yearsOfExperience: 5,
        skills: [{ name: "Python" }, { name: "Django" }],
        preferences: { preferredLocations: ["Remote"] },
      });
    await seedCareerMemory(built.db, {
      id: "memory-1",
      userId: "user-a",
      targetRoles: ["Backend Engineer"],
      preferredIndustries: [],
      careerGoals: [],
      version: 1,
      updatedAt: new Date().toISOString(),
    });
    built.repositories.jobPosting.upsert({
      id: "job-1",
      title: "Backend Engineer",
      company: "Acme",
      location: "Remote",
      employmentType: "full-time",
      requiredSkills: ["Python", "Django"],
      preferredSkills: [],
      minExperienceYears: 2,
      status: "ACTIVE",
      source: "internal",
      version: 1,
      updatedAt: new Date().toISOString(),
    });

    const matchRes = await request(built.app)
      .post("/api/v1/jobs/job-1/match")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.data.missingRequirements).toHaveLength(0);
  });
});
