import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { makeJob } from "../fixtures";

const JWT_SECRET = "dev-secret-change-me-in-production";
const auth = (userId: string) => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" })}` });

describe("Career intelligence HTTP API (readiness, recommendations, next actions)", () => {
  let built: BuiltApp;

  beforeEach(() => {
    built = buildApp(":memory:");
    built.repositories.jobPosting.upsert(makeJob({ id: "j-platform", title: "Platform Engineer", company: "Halcyon", requiredSkills: ["Go", "Kubernetes"], preferredSkills: [], minExperienceYears: 3 }));
    built.repositories.jobPosting.upsert(makeJob({ id: "j-data", title: "Data Engineer", company: "Tidewater", requiredSkills: ["Python", "Spark"], preferredSkills: [], minExperienceYears: 3 }));
    built.repositories.jobPosting.upsert(makeJob({ id: "j-closed", title: "Platform Engineer", company: "Gone", status: "CLOSED", requiredSkills: ["Go"] }));
  });
  afterEach(() => built.db.close());

  it("requires authentication", async () => {
    for (const path of ["/api/v1/readiness", "/api/v1/recommendations", "/api/v1/next-actions", "/api/v1/answers", "/api/v1/jobs/j-platform/apply"]) {
      expect((await request(built.app).get(path)).status).toBe(401);
    }
  });

  it("is honest for a brand-new user: no profile, no recommendations, clear first steps", async () => {
    const readiness = (await request(built.app).get("/api/v1/readiness").set(auth("u1"))).body.data;
    expect(readiness.profile).toMatchObject({ score: 0, met: 0 });
    const recs = await request(built.app).get("/api/v1/recommendations").set(auth("u1"));
    expect(recs.body).toMatchObject({ data: null, meta: { profileMissing: true } });
    const actions = (await request(built.app).get("/api/v1/next-actions").set(auth("u1"))).body.data;
    expect(actions[0]).toMatchObject({ kind: "UPLOAD_RESUME" });
  });

  it("recommends from the profile alone — target roles in the profile count, no memory needed", async () => {
    await request(built.app)
      .post("/api/v1/profile")
      .set(auth("u1"))
      .send({ displayName: "Ada", yearsOfExperience: 5, skills: [{ name: "Go" }, { name: "K8s" }, { name: "Python" }], preferences: { targetRoles: ["Platform Engineer"] } });
    const recs = (await request(built.app).get("/api/v1/recommendations").set(auth("u1"))).body.data;
    const high = recs.sections.find((s: { key: string }) => s.key === "HIGH_ALIGNMENT").items;
    // "K8s" is recognised as Kubernetes; the closed posting isn't recommended.
    expect(high.map((i: { job: { id: string } }) => i.job.id)).toEqual(["j-platform"]);
    expect(high[0].reasons[0]).toBe("You have every required skill: Go and Kubernetes");
    expect(recs.direction.role).toBe("Platform Engineer");

    // Running a match on the job page returns the same score the recommendation shows.
    const match = (await request(built.app).post("/api/v1/jobs/j-platform/match").set(auth("u1"))).body.data;
    expect(match.score).toBe(high[0].score);
    expect(match.provenance).toMatchObject({ algorithmVersion: "job-matching-v2", memoryId: "none" });
  });

  it("orders next actions from real state: a quiet application gets a follow-up", async () => {
    await request(built.app).post("/api/v1/profile").set(auth("u1")).send({ displayName: "Ada", skills: [{ name: "Go" }] });
    const created = (await request(built.app).post("/api/v1/applications").set(auth("u1")).send({ jobPostingId: "j-platform", status: "APPLIED", appliedAt: "2026-01-02" })).body.data;
    built.db.prepare("UPDATE job_applications SET last_activity_at = ? WHERE id = ?").run("2026-01-02T00:00:00.000Z", created.id);
    const actions = (await request(built.app).get("/api/v1/next-actions").set(auth("u1"))).body.data;
    const followUp = actions.find((a: { kind: string }) => a.kind === "FOLLOW_UP");
    expect(followUp).toMatchObject({ href: `/app/applications/${created.id}`, title: "Follow up: Platform Engineer at Halcyon" });
    // Other users see none of it.
    const other = (await request(built.app).get("/api/v1/next-actions").set(auth("u2"))).body.data;
    expect(other.some((a: { kind: string }) => a.kind === "FOLLOW_UP")).toBe(false);
  });
});
