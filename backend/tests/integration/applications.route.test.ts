import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";

const JWT_SECRET = "dev-secret-change-me-in-production";

function tokenFor(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" });
}

describe("Job Application Manager HTTP API", () => {
  let built: BuiltApp;
  const asUser = (userId: string) => {
    const auth = { Authorization: `Bearer ${tokenFor(userId)}` };
    return {
      post: (path: string, body: unknown = {}) => request(built.app).post(path).set(auth).send(body as object),
      patch: (path: string, body: unknown = {}) => request(built.app).patch(path).set(auth).send(body as object),
      get: (path: string) => request(built.app).get(path).set(auth),
      delete: (path: string) => request(built.app).delete(path).set(auth),
    };
  };

  beforeEach(() => {
    built = buildApp(":memory:");
  });

  afterEach(() => {
    built.db.close();
  });

  it("requires authentication on every route", async () => {
    const app = request(built.app);
    const responses = await Promise.all([
      app.post("/api/v1/applications").send({}),
      app.get("/api/v1/applications"),
      app.get("/api/v1/applications/analytics"),
      app.get("/api/v1/applications/x"),
      app.patch("/api/v1/applications/x").send({}),
      app.delete("/api/v1/applications/x"),
      app.post("/api/v1/applications/x/status").send({}),
      app.get("/api/v1/applications/x/activities"),
      app.post("/api/v1/applications/x/activities").send({}),
      app.post("/api/v1/applications/x/deadlines").send({}),
      app.patch("/api/v1/applications/x/deadlines/y").send({}),
    ]);
    expect(responses.map((r) => r.status)).toEqual(Array(11).fill(401));
  });

  it("walks an application through its lifecycle over real HTTP", async () => {
    const user = asUser("user-a");

    const created = await user.post("/api/v1/applications", {
      companyName: "Acme",
      jobTitle: "Backend Engineer",
      workArrangement: "REMOTE",
      tags: ["Backend", "Remote"],
      contacts: [{ name: "Sam", role: "Recruiter", email: "sam@acme.io" }],
      documents: [{ type: "RESUME", referenceId: "resume-1", versionId: "v3" }],
    });
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    expect((await user.post(`/api/v1/applications/${id}/status`, { status: "APPLIED" })).status).toBe(200);
    expect((await user.post(`/api/v1/applications/${id}/activities`, { type: "RECRUITER_RESPONSE" })).status).toBe(201);
    expect((await user.post(`/api/v1/applications/${id}/status`, { status: "INTERVIEWING" })).status).toBe(200);

    const deadline = await user.post(`/api/v1/applications/${id}/deadlines`, { type: "FOLLOW_UP", dueAt: "2099-01-01T09:00:00Z" });
    expect(deadline.status).toBe(201);
    expect(deadline.body.meta.created).toBe(true);
    const repeat = await user.post(`/api/v1/applications/${id}/deadlines`, { type: "FOLLOW_UP", dueAt: "2099-01-01T09:00:00Z" });
    expect(repeat.status).toBe(200);
    expect(repeat.body.meta.created).toBe(false);

    const done = await user.patch(`/api/v1/applications/${id}/deadlines/${deadline.body.data.id}`, { completed: true });
    expect(done.status).toBe(200);
    expect(done.body.data.state).toBe("COMPLETED");

    const detail = await user.get(`/api/v1/applications/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.application).toMatchObject({ status: "INTERVIEWING", version: 3 });
    expect(detail.body.data.application.documents[0]).toMatchObject({ type: "RESUME", versionId: "v3" });
    expect(detail.body.data.statusHistory.map((h: { toStatus: string }) => h.toStatus)).toEqual(["PLANNED", "APPLIED", "INTERVIEWING"]);
    expect(detail.body.data.activities.map((a: { type: string }) => a.type)).toEqual(["RECRUITER_RESPONSE", "FOLLOW_UP_SENT"]);
    expect(detail.body.data.allowedNextStatuses).toContain("OFFER");

    const activities = await user.get(`/api/v1/applications/${id}/activities`);
    expect(activities.body.meta.count).toBe(2);
  });

  it("returns 422 with a clear message for invalid input and invalid transitions", async () => {
    const user = asUser("user-a");
    const bad = await user.post("/api/v1/applications", { companyName: "Acme", priority: "CRITICAL" });
    expect(bad.status).toBe(422);
    expect(bad.body.error.code).toBe("VALIDATION_ERROR");

    const created = await user.post("/api/v1/applications", { companyName: "Acme" });
    const transition = await user.post(`/api/v1/applications/${created.body.data.id}/status`, { status: "ACCEPTED" });
    expect(transition.status).toBe(422);
    expect(transition.body.error.message).toMatch(/Cannot change status from PLANNED to ACCEPTED/);

    const patchStatus = await user.patch(`/api/v1/applications/${created.body.data.id}`, { status: "APPLIED" });
    expect(patchStatus.status).toBe(422);
    expect(patchStatus.body.error.message).toMatch(/\/status/);
  });

  it("returns 409 with the existing id when creating a duplicate", async () => {
    const user = asUser("user-a");
    const first = await user.post("/api/v1/applications", { companyName: "Acme", jobTitle: "Engineer" });
    const dup = await user.post("/api/v1/applications", { companyName: "Acme", jobTitle: "Engineer" });
    expect(dup.status).toBe(409);
    expect(dup.body.error.details).toEqual({ existingApplicationId: first.body.data.id });
  });

  it("returns 409 on a concurrent edit with a stale version", async () => {
    const user = asUser("user-a");
    const created = await user.post("/api/v1/applications", { companyName: "Acme" });
    const id = created.body.data.id;
    expect((await user.patch(`/api/v1/applications/${id}`, { notes: "tab 1", version: 1 })).status).toBe(200);
    const stale = await user.patch(`/api/v1/applications/${id}`, { notes: "tab 2", version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.details).toEqual({ currentVersion: 2 });
    expect((await user.get(`/api/v1/applications/${id}`)).body.data.application.notes).toBe("tab 1");
  });

  it("isolates users completely (IDOR)", async () => {
    const alice = asUser("alice");
    const bob = asUser("bob");
    const created = await alice.post("/api/v1/applications", { companyName: "Acme", notes: "private" });
    const id = created.body.data.id;

    const attempts = await Promise.all([
      bob.get(`/api/v1/applications/${id}`),
      bob.patch(`/api/v1/applications/${id}`, { notes: "hijacked" }),
      bob.post(`/api/v1/applications/${id}/status`, { status: "WITHDRAWN" }),
      bob.post(`/api/v1/applications/${id}/activities`, { type: "OTHER" }),
      bob.post(`/api/v1/applications/${id}/deadlines`, { type: "OTHER", dueAt: "2099-01-01" }),
      bob.get(`/api/v1/applications/${id}/activities`),
      bob.delete(`/api/v1/applications/${id}`),
    ]);
    expect(attempts.map((r) => r.status)).toEqual(Array(7).fill(404));
    for (const res of attempts) {
      expect(JSON.stringify(res.body)).not.toContain("private");
    }

    expect((await bob.get("/api/v1/applications")).body.meta.total).toBe(0);
    expect((await bob.get("/api/v1/applications/analytics")).body.data.total).toBe(0);
    const aliceView = await alice.get(`/api/v1/applications/${id}`);
    expect(aliceView.body.data.application).toMatchObject({ notes: "private", status: "PLANNED" });
  });

  it("searches, filters, sorts, and paginates", async () => {
    const user = asUser("user-a");
    await user.post("/api/v1/applications", { companyName: "Acme", jobTitle: "Backend", priority: "HIGH", status: "APPLIED" });
    await user.post("/api/v1/applications", { companyName: "Globex", jobTitle: "Frontend", priority: "LOW", status: "APPLIED" });
    await user.post("/api/v1/applications", { companyName: "Initech", jobTitle: "Backend", priority: "URGENT" });

    const backend = await user.get("/api/v1/applications?search=backend&sort=priority");
    expect(backend.body.data.map((a: { companyName: string }) => a.companyName)).toEqual(["Initech", "Acme"]);

    const applied = await user.get("/api/v1/applications?status=APPLIED&sort=company&order=desc");
    expect(applied.body.data.map((a: { companyName: string }) => a.companyName)).toEqual(["Globex", "Acme"]);

    const paged = await user.get("/api/v1/applications?pageSize=2&page=2&sort=company");
    expect(paged.body.meta).toEqual({ page: 2, pageSize: 2, total: 3 });
    expect(paged.body.data.map((a: { companyName: string }) => a.companyName)).toEqual(["Initech"]);

    const empty = await user.get("/api/v1/applications?search=nothing-here");
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual([]);

    const unknown = await user.get("/api/v1/applications?foo=bar");
    expect(unknown.status).toBe(422);
  });

  it("serves analytics from the user's own history", async () => {
    const user = asUser("user-a");
    const a = await user.post("/api/v1/applications", { companyName: "A", status: "APPLIED" });
    await user.post("/api/v1/applications", { companyName: "B", status: "APPLIED" });
    await user.post(`/api/v1/applications/${a.body.data.id}/status`, { status: "INTERVIEWING" });

    const res = await user.get("/api/v1/applications/analytics");
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ total: 2, submitted: 2, interviewed: 1, rates: { interview: 50, response: 50 } });
  });

  it("creates an application from a job posting", async () => {
    built.repositories.jobPosting.upsert({
      id: "job-1",
      title: "Platform Engineer",
      company: "Acme",
      location: "Remote",
      employmentType: "full-time",
      requiredSkills: [],
      preferredSkills: [],
      minExperienceYears: null,
      status: "ACTIVE",
      source: "internal",
      version: 1,
      updatedAt: new Date().toISOString(),
    });
    const res = await asUser("user-a").post("/api/v1/applications", { jobPostingId: "job-1" });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ origin: "JOB_POSTING", jobTitle: "Platform Engineer", employmentType: "FULL_TIME" });
  });

  it("deletes an application", async () => {
    const user = asUser("user-a");
    const created = await user.post("/api/v1/applications", { companyName: "Acme" });
    const del = await user.delete(`/api/v1/applications/${created.body.data.id}`);
    expect(del.status).toBe(204);
    expect((await user.get(`/api/v1/applications/${created.body.data.id}`)).status).toBe(404);
  });

  it("feeds the dashboard's application summary", async () => {
    const user = asUser("user-a");
    const created = await user.post("/api/v1/applications", { companyName: "Acme", status: "APPLIED" });
    await user.post(`/api/v1/applications/${created.body.data.id}/deadlines`, { type: "RESPONSE", dueAt: "2020-01-01" });

    const dash = await user.get("/api/v1/dashboard");
    expect(dash.body.data.applications.status).toBe("OK");
    expect(dash.body.data.applications.data).toMatchObject({ total: 1, awaitingResponse: 1, overdueDeadlines: 1 });
    expect(dash.body.data.actions[0]).toMatchObject({ category: "APPLICATIONS", priority: "HIGH" });
  });
});
