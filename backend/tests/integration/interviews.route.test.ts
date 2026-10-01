import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { makeJob } from "../fixtures";

const JWT_SECRET = "dev-secret-change-me-in-production";
const auth = (userId: string) => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" })}` });

const STAR =
  "At my last company our deploys took 25 minutes and the team was losing hours every week. I designed a parallel pipeline, I migrated builds to cached layers and I set up canary releases with automatic rollback over about six weeks. As a result deploys dropped to 6 minutes and we shipped three times as often, which reduced incidents caused by rushed releases by 40% across the quarter and gave the team back roughly a day a week.";

describe("Interview Preparation HTTP API", () => {
  let built: BuiltApp;
  let applicationId: string;

  beforeEach(async () => {
    built = buildApp(":memory:");
    built.repositories.jobPosting.upsert(makeJob({ id: "j1", title: "Platform Engineer", company: "Halcyon", requiredSkills: ["Go", "Terraform"], preferredSkills: [] }));
    await request(built.app)
      .post("/api/v1/profile")
      .set(auth("u1"))
      .send({ displayName: "Ada", skills: [{ name: "Go" }], experience: [{ organization: "Northwind", role: "Senior Engineer", current: true }] });
    applicationId = (await request(built.app).post("/api/v1/applications").set(auth("u1")).send({ jobPostingId: "j1", status: "INTERVIEWING" })).body.data.id;
    await request(built.app).post(`/api/v1/applications/${applicationId}/deadlines`).set(auth("u1")).send({ type: "INTERVIEW", dueAt: "2099-03-02T10:00:00.000Z" });
  });
  afterEach(() => built.db.close());

  const create = (body: Record<string, unknown>, userId = "u1") => request(built.app).post("/api/v1/interview-preps").set(auth(userId)).send(body);

  it("requires authentication", async () => {
    expect((await request(built.app).get("/api/v1/interview-preps")).status).toBe(401);
    expect((await request(built.app).post("/api/v1/interview-preps").send({})).status).toBe(401);
  });

  it("builds a plan from the linked application, its posting and the profile", async () => {
    const res = await create({ applicationId, interviewType: "TECHNICAL" });
    expect(res.status).toBe(201);
    const { prep, topics, questions, readiness, application } = res.body.data;
    expect(prep).toMatchObject({ company: "Halcyon", role: "Platform Engineer", jobPostingId: "j1", interviewAt: "2099-03-02T10:00:00.000Z", status: "ACTIVE" });
    expect(application).toEqual({ id: applicationId, status: "INTERVIEWING", exists: true });
    expect(topics.map((t: { key: string }) => t.key)).toEqual(["company", "experience", "skill:go", "skill:terraform"]);
    expect(topics.find((t: { key: string }) => t.key === "skill:terraform")).toMatchObject({ inProfile: false, practised: 0 });
    expect(questions.every((q: { source: string }) => ["SYSTEM", "PROFILE", "COMPANY"].includes(q.source))).toBe(true);
    expect(readiness.met).toBe(1); // only "interview date set"
    // One active preparation per application.
    const again = await create({ applicationId, interviewType: "BEHAVIORAL" });
    expect(again.status).toBe(409);
    expect(again.body.error.details.existingPrepId).toBe(prep.id);
  });

  it("supports manual preparation and validates input", async () => {
    expect((await create({ interviewType: "BEHAVIORAL" })).status).toBe(422);
    expect((await create({ company: "Acme", role: "SRE", interviewType: "PHONE" })).status).toBe(422);
    expect((await create({ company: "Acme", role: "SRE", interviewType: "SCREENING", interviewAt: "not a date" })).status).toBe(422);
    const ok = await create({ company: "Acme", role: "SRE", interviewType: "SCREENING" });
    expect(ok.status).toBe(201);
    expect(ok.body.data.prep).toMatchObject({ applicationId: null, interviewAt: null });
  });

  it("keeps each user's preparation private", async () => {
    const prepId = (await create({ applicationId, interviewType: "BEHAVIORAL" })).body.data.prep.id;
    expect((await request(built.app).get(`/api/v1/interview-preps/${prepId}`).set(auth("u2"))).status).toBe(404);
    expect((await request(built.app).delete(`/api/v1/interview-preps/${prepId}`).set(auth("u2"))).status).toBe(404);
    expect((await create({ applicationId, interviewType: "BEHAVIORAL" }, "u2")).status).toBe(404);
    expect((await request(built.app).get("/api/v1/interview-preps").set(auth("u2"))).body.data).toEqual([]);
  });

  it("records practice with a structure check and the user's own confidence", async () => {
    const detail = (await create({ applicationId, interviewType: "BEHAVIORAL" })).body.data;
    const q = detail.questions.find((x: { topicKey: string }) => x.topicKey === "behavioral");
    const url = `/api/v1/interview-preps/${detail.prep.id}/questions/${q.id}/attempts`;
    expect((await request(built.app).post(url).set(auth("u1")).send({ answer: "   " })).status).toBe(422);
    expect((await request(built.app).post(url).set(auth("u1")).send({ answer: STAR, confidence: 9 })).status).toBe(422);
    const attempt = await request(built.app).post(url).set(auth("u1")).send({ answer: STAR, durationSeconds: 95, confidence: 3 });
    expect(attempt.status).toBe(201);
    expect(attempt.body.data.feedback.checks.find((c: { key: string }) => c.key === "star").status).toBe("GOOD");
    const rated = await request(built.app).patch(`/api/v1/interview-preps/${detail.prep.id}/attempts/${attempt.body.data.id}`).set(auth("u1")).send({ confidence: 5 });
    expect(rated.body.data.confidence).toBe(5);
    const after = (await request(built.app).get(`/api/v1/interview-preps/${detail.prep.id}`).set(auth("u1"))).body.data;
    expect(after.questions.find((x: { id: string }) => x.id === q.id)).toMatchObject({ attempts: 1, latestConfidence: 5 });
    expect(after.topics.find((t: { key: string }) => t.key === "behavioral")).toMatchObject({ practised: 1, bestConfidence: 5 });
    // Audit never contains the answer text.
    const audit = built.db.prepare("SELECT metadata FROM audit_events WHERE event_type LIKE 'INTERVIEW_%'").all() as Array<{ metadata: string }>;
    expect(audit.some((a) => a.metadata.includes("deploys"))).toBe(false);
  });

  it("runs a timed mock interview and counts it towards readiness", async () => {
    const detail = (await create({ applicationId, interviewType: "MIXED" })).body.data;
    const prepId = detail.prep.id;
    const started = await request(built.app).post(`/api/v1/interview-preps/${prepId}/mocks`).set(auth("u1")).send({ questionCount: 4, secondsPerQuestion: 90 });
    expect(started.status).toBe(201);
    const { mock, questions } = started.body.data;
    expect(questions).toHaveLength(4);
    // Spread across topics: no two from the same topic in the first round.
    expect(new Set(questions.map((q: { topicKey: string }) => q.topicKey)).size).toBe(4);
    expect((await request(built.app).post(`/api/v1/interview-preps/${prepId}/mocks/${mock.id}/complete`).set(auth("u1"))).status).toBe(422);
    const outside = detail.questions.find((q: { id: string }) => !mock.questionIds.includes(q.id));
    expect((await request(built.app).post(`/api/v1/interview-preps/${prepId}/questions/${outside.id}/attempts`).set(auth("u1")).send({ answer: STAR, mockId: mock.id })).status).toBe(422);
    await request(built.app).post(`/api/v1/interview-preps/${prepId}/questions/${questions[0].id}/attempts`).set(auth("u1")).send({ answer: STAR, mockId: mock.id });
    const done = await request(built.app).post(`/api/v1/interview-preps/${prepId}/mocks/${mock.id}/complete`).set(auth("u1"));
    expect(done.body.data).toMatchObject({ status: "COMPLETED", answered: 1 });
    const readiness = (await request(built.app).get(`/api/v1/interview-preps/${prepId}`).set(auth("u1"))).body.data.readiness;
    expect(readiness.checks.find((c: { key: string }) => c.key === "mock").met).toBe(true);
  });

  it("adds what a new interview type needs without losing practice, and rejects no-op status changes", async () => {
    const detail = (await create({ company: "Acme", role: "SRE", interviewType: "SCREENING" })).body.data;
    const prepId = detail.prep.id;
    await request(built.app).post(`/api/v1/interview-preps/${prepId}/questions/${detail.questions[0].id}/attempts`).set(auth("u1")).send({ answer: STAR });
    const changed = await request(built.app).patch(`/api/v1/interview-preps/${prepId}`).set(auth("u1")).send({ interviewType: "SYSTEM_DESIGN", version: 1 });
    expect(changed.status).toBe(200);
    expect(changed.body.data.topics.map((t: { key: string }) => t.key)).toEqual(expect.arrayContaining(["screening", "company", "system_design"]));
    expect(changed.body.data.attempts).toHaveLength(1);
    expect((await request(built.app).patch(`/api/v1/interview-preps/${prepId}`).set(auth("u1")).send({ status: "ACTIVE", version: 2 })).status).toBe(422);
    expect((await request(built.app).patch(`/api/v1/interview-preps/${prepId}`).set(auth("u1")).send({ status: "COMPLETED", version: 1 })).status).toBe(409);
    const own = await request(built.app).post(`/api/v1/interview-preps/${prepId}/questions`).set(auth("u1")).send({ text: "What does on-call look like?" });
    expect(own.body.data).toMatchObject({ topicKey: "own", source: "USER" });
  });

  it("deletes the preparation and erases the answers", async () => {
    const detail = (await create({ applicationId, interviewType: "BEHAVIORAL" })).body.data;
    await request(built.app).post(`/api/v1/interview-preps/${detail.prep.id}/questions/${detail.questions[0].id}/attempts`).set(auth("u1")).send({ answer: STAR });
    expect((await request(built.app).delete(`/api/v1/interview-preps/${detail.prep.id}`).set(auth("u1"))).status).toBe(204);
    expect(built.db.prepare("SELECT COUNT(*) AS n FROM interview_attempts").get()).toEqual({ n: 0 });
    expect((await request(built.app).get(`/api/v1/interview-preps/${detail.prep.id}`).set(auth("u1"))).status).toBe(404);
    // A new preparation for the same application is allowed again.
    expect((await create({ applicationId, interviewType: "BEHAVIORAL" })).status).toBe(201);
  });

  it("shows up on the dashboard and turns the interview next action into practice", async () => {
    const before = (await request(built.app).get("/api/v1/next-actions").set(auth("u1"))).body.data.find((a: { kind: string }) => a.kind === "INTERVIEW_PREP");
    expect(before.href).toBe(`/app/interviews/new?applicationId=${applicationId}`);
    const prepId = (await create({ applicationId, interviewType: "BEHAVIORAL" })).body.data.prep.id;
    const after = (await request(built.app).get("/api/v1/next-actions").set(auth("u1"))).body.data.find((a: { kind: string }) => a.kind === "INTERVIEW_PREP");
    expect(after).toMatchObject({ href: `/app/interviews/${prepId}`, cta: "Practise" });
    const dashboard = (await request(built.app).get("/api/v1/dashboard").set(auth("u1"))).body.data;
    expect(dashboard.interviews).toMatchObject({ status: "OK", data: [{ prepId, company: "Halcyon" }] });
  });
});
