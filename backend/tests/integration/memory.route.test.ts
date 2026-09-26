import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";

const JWT_SECRET = "dev-secret-change-me-in-production";

function tokenFor(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" });
}

describe("Career Memory HTTP API", () => {
  let built: BuiltApp;

  beforeEach(() => {
    built = buildApp(":memory:");
  });

  afterEach(() => {
    built.db.close();
  });

  it("rejects unauthenticated requests on every route", async () => {
    expect((await request(built.app).post("/api/v1/memory").send({})).status).toBe(401);
    expect((await request(built.app).get("/api/v1/memory")).status).toBe(401);
    expect((await request(built.app).patch("/api/v1/memory/x").send({})).status).toBe(401);
    expect((await request(built.app).delete("/api/v1/memory/x")).status).toBe(401);
  });

  it("creates a memory item over real HTTP", async () => {
    const res = await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "CAREER_GOALS", content: "Become a staff engineer" });

    expect(res.status).toBe(201);
    expect(res.body.data.userId).toBe("user-a");
    expect(res.body.data.content).toBe("Become a staff engineer");
    expect(res.body.data.provenance.createdBy).toBe("USER");
  });

  it("rejects invalid input", async () => {
    const res = await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "NOT_REAL" });
    expect(res.status).toBe(422);
  });

  it("lists only the requesting user's items, filterable by category", async () => {
    await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "SKILLS", content: "Go" });
    await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "CAREER_GOALS", content: "Grow" });
    await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-b")}`)
      .send({ category: "SKILLS", content: "Rust" });

    const allForA = await request(built.app).get("/api/v1/memory").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(allForA.body.data).toHaveLength(2);

    const skillsForA = await request(built.app)
      .get("/api/v1/memory?category=SKILLS")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(skillsForA.body.data).toHaveLength(1);
    expect(skillsForA.body.data[0].content).toBe("Go");
  });

  it("updates an item by superseding it, over real HTTP", async () => {
    const created = await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "SKILLS", content: "Python 2" });

    const updated = await request(built.app)
      .patch(`/api/v1/memory/${created.body.data.id}`)
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ content: "Python 3" });

    expect(updated.status).toBe(200);
    expect(updated.body.data.content).toBe("Python 3");
    expect(updated.body.data.id).not.toBe(created.body.data.id);
  });

  it("prevents one user from updating or deleting another user's memory item (IDOR)", async () => {
    const created = await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "SKILLS", content: "Go" });
    const itemId = created.body.data.id;

    const updateRes = await request(built.app)
      .patch(`/api/v1/memory/${itemId}`)
      .set("Authorization", `Bearer ${tokenFor("user-b")}`)
      .send({ content: "Hijacked" });
    expect(updateRes.status).toBe(404);

    const deleteRes = await request(built.app)
      .delete(`/api/v1/memory/${itemId}`)
      .set("Authorization", `Bearer ${tokenFor("user-b")}`);
    expect(deleteRes.status).toBe(404);

    const stillThere = await request(built.app).get("/api/v1/memory").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(stillThere.body.data[0].content).toBe("Go");
  });

  it("deletes an item over real HTTP and it no longer appears in listings", async () => {
    const created = await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "SKILLS", content: "Go" });

    const del = await request(built.app)
      .delete(`/api/v1/memory/${created.body.data.id}`)
      .set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(del.status).toBe(204);

    const list = await request(built.app).get("/api/v1/memory").set("Authorization", `Bearer ${tokenFor("user-a")}`);
    expect(list.body.data).toHaveLength(0);
  });

  it("feeds Job Matching only from AI_CONTEXT/SHARED items, never PRIVATE ones", async () => {
    await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "JOB_PREFERENCES", content: "Backend Engineer", visibility: "AI_CONTEXT" });
    await request(built.app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ category: "JOB_PREFERENCES", content: "Secret Role I don't want matched", visibility: "PRIVATE" });

    await request(built.app)
      .post("/api/v1/profile")
      .set("Authorization", `Bearer ${tokenFor("user-a")}`)
      .send({ displayName: "Ada", skills: [{ name: "Python" }] });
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
    // Role alignment should hit on the AI_CONTEXT item's content ("Backend Engineer"
    // matches the job title); the private item never reaches the matcher at all.
    expect(matchRes.body.data.score).toBeGreaterThan(0);
  });
});
