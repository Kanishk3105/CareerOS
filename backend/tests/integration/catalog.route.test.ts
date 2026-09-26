import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { makeJob } from "../fixtures";

const JWT_SECRET = "dev-secret-change-me-in-production";
const auth = (userId: string) => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" })}` });

describe("Catalog HTTP API (jobs, matches, activity)", () => {
  let built: BuiltApp;

  beforeEach(() => {
    built = buildApp(":memory:");
    built.repositories.jobPosting.upsert(makeJob({ id: "j1", title: "Platform Engineer", company: "Halcyon", updatedAt: "2026-01-03T00:00:00.000Z" }));
    built.repositories.jobPosting.upsert(makeJob({ id: "j2", title: "Data Engineer", company: "Tidewater", requiredSkills: ["Spark"], updatedAt: "2026-01-02T00:00:00.000Z" }));
    built.repositories.jobPosting.upsert(makeJob({ id: "j3", title: "Closed Role", status: "CLOSED", updatedAt: "2026-01-04T00:00:00.000Z" }));
  });

  afterEach(() => built.db.close());

  it("requires authentication", async () => {
    for (const path of ["/api/v1/jobs", "/api/v1/jobs/j1", "/api/v1/matches", "/api/v1/activity"]) {
      expect((await request(built.app).get(path)).status).toBe(401);
    }
  });

  it("lists only active postings, newest first, with pagination metadata", async () => {
    const res = await request(built.app).get("/api/v1/jobs").set(auth("u1"));
    expect(res.status).toBe(200);
    expect(res.body.data.map((j: { id: string }) => j.id)).toEqual(["j1", "j2"]);
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 2 });
  });

  it("searches title, company and skills", async () => {
    const bySkill = await request(built.app).get("/api/v1/jobs?search=spark").set(auth("u1"));
    expect(bySkill.body.data.map((j: { id: string }) => j.id)).toEqual(["j2"]);
    const byCompany = await request(built.app).get("/api/v1/jobs?search=HALCYON").set(auth("u1"));
    expect(byCompany.body.data.map((j: { id: string }) => j.id)).toEqual(["j1"]);
  });

  it("rejects unknown or invalid query parameters", async () => {
    expect((await request(built.app).get("/api/v1/jobs?sort=salary").set(auth("u1"))).status).toBe(422);
    expect((await request(built.app).get("/api/v1/jobs?pageSize=500").set(auth("u1"))).status).toBe(422);
  });

  it("opens a single posting, including inactive ones, and 404s unknown ids", async () => {
    expect((await request(built.app).get("/api/v1/jobs/j3").set(auth("u1"))).body.data.status).toBe("CLOSED");
    expect((await request(built.app).get("/api/v1/jobs/nope").set(auth("u1"))).status).toBe(404);
  });

  it("lists only the caller's matches, with job context", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set(auth("u1"))
      .send({ displayName: "Ada", skills: [{ name: "Python" }] });
    await request(built.app)
      .post("/api/v1/memory")
      .set(auth("u1"))
      .send({ category: "JOB_PREFERENCES", content: "Platform Engineer", visibility: "AI_CONTEXT" });
    expect((await request(built.app).post("/api/v1/jobs/j1/match").set(auth("u1"))).status).toBe(200);

    const mine = await request(built.app).get("/api/v1/matches").set(auth("u1"));
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0].job).toMatchObject({ title: "Platform Engineer", company: "Halcyon" });

    const theirs = await request(built.app).get("/api/v1/matches").set(auth("u2"));
    expect(theirs.body.data).toEqual([]);
  });

  it("shows the caller's own activity trail only, without request ids", async () => {
    await request(built.app).post("/api/v1/applications").set(auth("u1")).send({ companyName: "Acme" });
    await request(built.app).post("/api/v1/applications").set(auth("u2")).send({ companyName: "Globex" });

    const res = await request(built.app).get("/api/v1/activity").set(auth("u1"));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ eventType: "APPLICATION_CREATED", outcome: "success" });
    expect(res.body.data[0]).not.toHaveProperty("requestId");
    expect(JSON.stringify(res.body)).not.toContain("Acme");

    expect((await request(built.app).get("/api/v1/activity?limit=0").set(auth("u1"))).status).toBe(422);
  });
});
