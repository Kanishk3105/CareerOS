import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { makeJob } from "../fixtures";
import { makePdf, RESUME_LINES } from "../resumeFiles";
import { jobSpecificQuestion, standardQuestion } from "../../src/services/apply/questionCatalog";

const JWT_SECRET = "dev-secret-change-me-in-production";
const auth = (userId: string) => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" })}` });

describe("Easy Apply HTTP API", () => {
  let built: BuiltApp;
  let resumeId: string;

  const count = (table: string) => (built.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

  beforeEach(async () => {
    built = buildApp(":memory:");
    built.repositories.jobPosting.upsert(
      makeJob({
        id: "job-berlin",
        title: "Platform Engineer",
        company: "Lumen Freight",
        location: "Berlin",
        requiredSkills: ["Go"],
        questions: [
          standardQuestion("years_experience"),
          standardQuestion("linkedin_url", false),
          standardQuestion("work_authorization:EU"),
          standardQuestion("notice_period"),
          jobSpecificQuestion("why_company", "What draws you to Lumen Freight?"),
        ],
      })
    );
    built.repositories.jobPosting.upsert(
      makeJob({ id: "job-amsterdam", title: "Data Engineer", company: "Tidewater", location: "Amsterdam", questions: [standardQuestion("work_authorization:EU"), standardQuestion("notice_period")] })
    );
    built.repositories.jobPosting.upsert(makeJob({ id: "job-london", title: "SRE", company: "Northwind", location: "London", questions: [standardQuestion("work_authorization:UK")] }));
    built.repositories.jobPosting.upsert(makeJob({ id: "job-closed", title: "Closed", company: "Gone", status: "CLOSED", questions: [] }));

    await request(built.app)
      .post("/api/v1/profile")
      .set(auth("u1"))
      .send({
        displayName: "Ada Rivera",
        yearsOfExperience: 6,
        contact: { email: "ada@example.com", phone: "+351 912 345 678" },
        links: { linkedin: "https://linkedin.com/in/ada" },
        location: { city: "Lisbon", country: "Portugal" },
        skills: [{ name: "Go" }],
      });
    resumeId = (
      await request(built.app).post("/api/v1/resumes").set(auth("u1")).set("Content-Type", "application/pdf").set("X-File-Name", "cv.pdf").send(makePdf(RESUME_LINES))
    ).body.data.id;
  });
  afterEach(() => built.db.close());

  const fullAnswers = {
    years_experience: "6",
    linkedin_url: "https://linkedin.com/in/ada",
    "work_authorization:EU": "Yes",
    notice_period: "1 month",
    "job:why_company": "Logistics infrastructure at scale.",
  };
  const submit = (jobId: string, body: Record<string, unknown>, userId = "u1") => request(built.app).post(`/api/v1/jobs/${jobId}/apply`).set(auth(userId)).send(body);

  it("prepares from the profile: known answers, what needs confirming, what's missing", async () => {
    const res = await request(built.app).get("/api/v1/jobs/job-berlin/apply").set(auth("u1"));
    expect(res.status).toBe(200);
    const prep = res.body.data;
    expect(prep.job.id).toBe("job-berlin");
    expect(prep.applicant).toMatchObject({ name: { value: "Ada Rivera", source: "PROFILE" }, email: { value: "ada@example.com" }, location: { value: "Lisbon, Portugal" } });
    expect(prep.defaultResumeId).toBe(resumeId);
    const status = Object.fromEntries(prep.questions.map((q: { key: string; status: string; answer: string | null; source: string | null }) => [q.key, [q.status, q.answer, q.source]]));
    expect(status).toEqual({
      years_experience: ["KNOWN", "6", "PROFILE"],
      linkedin_url: ["KNOWN", "https://linkedin.com/in/ada", "PROFILE"],
      "work_authorization:EU": ["MISSING", null, null],
      notice_period: ["MISSING", null, null],
      "job:why_company": ["MISSING", null, null],
    });
    expect(prep.readiness).toMatchObject({ ready: false, blockers: [], known: 2, toAnswer: 3, toConfirm: 0 });
    expect(prep.channel).toEqual({ key: "CAREEROS_CATALOG", developmentData: false });
  });

  it("applies to exactly the posting in the URL and records what was sent", async () => {
    const res = await submit("job-berlin", { resumeId, answers: fullAnswers, confirmedSensitive: ["work_authorization:EU"], idempotencyKey: "req-berlin-1" });
    expect(res.status).toBe(201);
    const { application, submission } = res.body.data;
    expect(application).toMatchObject({ jobPostingId: "job-berlin", companyName: "Lumen Freight", jobTitle: "Platform Engineer", status: "APPLIED", source: "CareerOS Easy Apply", origin: "JOB_POSTING" });
    expect(application.appliedAt).toBeTruthy();
    expect(application.documents).toEqual([expect.objectContaining({ type: "RESUME", referenceId: resumeId })]);
    expect(submission).toMatchObject({ applicationId: application.id, jobPostingId: "job-berlin", resumeId, channel: "CAREEROS_CATALOG" });
    expect(submission.snapshot.job).toMatchObject({ id: "job-berlin", company: "Lumen Freight" });
    expect(submission.snapshot.answers.find((a: { key: string }) => a.key === "years_experience")).toMatchObject({ answer: "6", source: "PROFILE" });

    // The stored record — not just the response — points at the same job.
    const stored = (await request(built.app).get(`/api/v1/applications/${application.id}`).set(auth("u1"))).body.data;
    expect(stored.application).toMatchObject({ jobPostingId: "job-berlin", status: "APPLIED" });
    expect(stored.statusHistory.at(-1)).toMatchObject({ fromStatus: null, toStatus: "APPLIED", note: "Submitted with Easy Apply" });
    const subs = (await request(built.app).get(`/api/v1/applications/${application.id}/submissions`).set(auth("u1"))).body.data;
    expect(subs).toHaveLength(1);
    const usage = (await request(built.app).get(`/api/v1/resumes/${resumeId}`).set(auth("u1"))).body.data.usedBy;
    expect(usage).toEqual([expect.objectContaining({ applicationId: application.id, companyName: "Lumen Freight" })]);
  });

  it("never reports success without persisting: missing answers write nothing", async () => {
    const res = await submit("job-berlin", { resumeId, answers: { years_experience: "6" }, idempotencyKey: "req-missing-1" });
    expect(res.status).toBe(422);
    expect(res.body.error.details.missing).toEqual(["work_authorization:EU", "notice_period", "job:why_company"]);
    expect(count("job_applications")).toBe(0);
    expect(count("application_submissions")).toBe(0);
  });

  it("requires explicit confirmation of sensitive answers, every time", async () => {
    const res = await submit("job-berlin", { resumeId, answers: fullAnswers, idempotencyKey: "req-unconfirmed" });
    expect(res.status).toBe(422);
    expect(res.body.error.details.needsConfirmation).toEqual(["work_authorization:EU"]);
    expect(count("job_applications")).toBe(0);
  });

  it("validates answers against the question type", async () => {
    const res = await submit("job-berlin", { resumeId, answers: { ...fullAnswers, "work_authorization:EU": "Probably", years_experience: "six" }, confirmedSensitive: ["work_authorization:EU"], idempotencyKey: "req-types" });
    expect(res.status).toBe(422);
    expect(res.body.error.details.problems).toHaveLength(2);
  });

  it("remembers shared answers for the same question only — never across regions, never job-specific ones", async () => {
    const res = await submit("job-berlin", {
      resumeId,
      answers: fullAnswers,
      confirmedSensitive: ["work_authorization:EU"],
      remember: ["work_authorization:EU", "notice_period", "job:why_company", "years_experience"],
      idempotencyKey: "req-remember",
    });
    expect(res.body.data.savedAnswers).toEqual(["work_authorization:EU", "notice_period"]);

    const amsterdam = (await request(built.app).get("/api/v1/jobs/job-amsterdam/apply").set(auth("u1"))).body.data.questions;
    expect(amsterdam.map((q: { key: string; status: string; source: string }) => [q.key, q.status, q.source])).toEqual([
      ["work_authorization:EU", "CONFIRM", "SAVED_ANSWER"],
      ["notice_period", "KNOWN", "SAVED_ANSWER"],
    ]);
    const london = (await request(built.app).get("/api/v1/jobs/job-london/apply").set(auth("u1"))).body.data.questions;
    expect(london[0]).toMatchObject({ key: "work_authorization:UK", status: "MISSING", answer: null });

    const saved = (await request(built.app).get("/api/v1/answers").set(auth("u1"))).body.data.answers;
    expect(saved.map((a: { questionKey: string }) => a.questionKey).sort()).toEqual(["notice_period", "work_authorization:EU"]);
    // Another user sees none of it.
    expect((await request(built.app).get("/api/v1/answers").set(auth("u2"))).body.data.answers).toEqual([]);
  });

  it("protects against applying twice; a retried request returns the original result", async () => {
    const body = { resumeId, answers: fullAnswers, confirmedSensitive: ["work_authorization:EU"], idempotencyKey: "req-dup-1" };
    const first = await submit("job-berlin", body);
    const retry = await submit("job-berlin", body);
    expect(retry.status).toBe(200);
    expect(retry.body.data).toMatchObject({ replayed: true, application: { id: first.body.data.application.id } });
    const again = await submit("job-berlin", { ...body, idempotencyKey: "req-dup-2" });
    expect(again.status).toBe(409);
    expect(again.body.error.details).toEqual({ existingApplicationId: first.body.data.application.id });
    const reused = await submit("job-amsterdam", { ...body, answers: {} });
    expect(reused.status).toBe(409);
    expect(count("job_applications")).toBe(1);
    expect(count("application_submissions")).toBe(1);
  });

  it("completes a saved application for the role instead of creating a second one", async () => {
    const saved = (await request(built.app).post("/api/v1/applications").set(auth("u1")).send({ jobPostingId: "job-berlin" })).body.data;
    const prep = (await request(built.app).get("/api/v1/jobs/job-berlin/apply").set(auth("u1"))).body.data;
    expect(prep).toMatchObject({ existingApplication: { id: saved.id, status: "PLANNED" }, alreadySubmitted: false });
    const res = await submit("job-berlin", { resumeId, answers: fullAnswers, confirmedSensitive: ["work_authorization:EU"], idempotencyKey: "req-saved" });
    expect(res.status).toBe(201);
    expect(res.body.data.application).toMatchObject({ id: saved.id, status: "APPLIED" });
    expect(count("job_applications")).toBe(1);
    const history = (await request(built.app).get(`/api/v1/applications/${saved.id}`).set(auth("u1"))).body.data.statusHistory;
    expect(history.map((h: { toStatus: string }) => h.toStatus)).toEqual(["PLANNED", "APPLIED"]);
  });

  it("refuses stray answers, other users' resumes, closed postings and mismatched matches", async () => {
    const base = { resumeId, answers: fullAnswers, confirmedSensitive: ["work_authorization:EU"] };
    expect((await submit("job-berlin", { ...base, answers: { ...fullAnswers, salary: "lots" }, idempotencyKey: "req-stray" })).status).toBe(422);
    expect((await submit("job-berlin", { ...base, idempotencyKey: "req-other-user" }, "u2")).status).toBe(404);
    expect((await submit("job-closed", { resumeId, answers: {}, idempotencyKey: "req-closed" })).status).toBe(422);
    expect((await submit("job-nope", { resumeId, answers: {}, idempotencyKey: "req-unknown" })).status).toBe(404);
    const matchA = (await request(built.app).post("/api/v1/jobs/job-amsterdam/match").set(auth("u1"))).body.data;
    const mismatched = await submit("job-berlin", { ...base, matchId: matchA.id, idempotencyKey: "req-mismatch" });
    expect(mismatched.status).toBe(422);
    expect(count("job_applications")).toBe(0);
  });
});

describe("Saved answers HTTP API", () => {
  let built: BuiltApp;
  beforeEach(() => {
    built = buildApp(":memory:");
  });
  afterEach(() => built.db.close());

  it("saves, validates, lists and deletes shared answers", async () => {
    const list = (await request(built.app).get("/api/v1/answers").set(auth("u1"))).body.data;
    expect(list.questions.map((q: { key: string }) => q.key)).toContain("notice_period");
    // Questions the profile answers aren't duplicated here.
    expect(list.questions.map((q: { key: string }) => q.key)).not.toContain("linkedin_url");

    const put = await request(built.app).put("/api/v1/answers/notice_period").set(auth("u1")).send({ answer: "2 weeks" });
    expect(put.status).toBe(200);
    expect(put.body.data).toMatchObject({ questionKey: "notice_period", answer: "2 weeks", sensitive: false, version: 1 });
    const updated = await request(built.app).put("/api/v1/answers/notice_period").set(auth("u1")).send({ answer: "1 month" });
    expect(updated.body.data).toMatchObject({ answer: "1 month", version: 2 });

    expect((await request(built.app).put("/api/v1/answers/notice_period").set(auth("u1")).send({ answer: "whenever" })).status).toBe(422);
    expect((await request(built.app).put("/api/v1/answers/job:why_company").set(auth("u1")).send({ answer: "x" })).status).toBe(422);
    expect((await request(built.app).put("/api/v1/answers/linkedin_url").set(auth("u1")).send({ answer: "https://x.y" })).status).toBe(422);
    expect((await request(built.app).put(`/api/v1/answers/${encodeURIComponent("work_authorization:EU")}`).set(auth("u1")).send({ answer: "Yes" })).body.data.sensitive).toBe(true);

    expect((await request(built.app).delete("/api/v1/answers/notice_period").set(auth("u2"))).status).toBe(404);
    expect((await request(built.app).delete("/api/v1/answers/notice_period").set(auth("u1"))).status).toBe(204);
  });
});
