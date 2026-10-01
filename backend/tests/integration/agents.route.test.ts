import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp, BuiltApp } from "../../src/app";
import { makeJob } from "../fixtures";
import { makePdf, RESUME_LINES } from "../resumeFiles";
import { standardQuestion } from "../../src/services/apply/questionCatalog";

const JWT_SECRET = "dev-secret-change-me-in-production";
const auth = (userId: string) => ({ Authorization: `Bearer ${jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "1h" })}` });

describe("Agents HTTP API", () => {
  let built: BuiltApp;

  beforeEach(() => {
    built = buildApp(":memory:");
    built.repositories.jobPosting.upsert(
      makeJob({ id: "j1", title: "Platform Engineer", company: "Halcyon", requiredSkills: ["Go", "Kubernetes"], preferredSkills: [], minExperienceYears: 3, questions: [standardQuestion("notice_period"), standardQuestion("work_authorization:EU")] })
    );
    built.repositories.jobPosting.upsert(makeJob({ id: "j2", title: "Data Engineer", company: "Tidewater", requiredSkills: ["Spark"], preferredSkills: [] }));
  });
  afterEach(() => built.db.close());

  const agents = async (userId = "u1") => (await request(built.app).get("/api/v1/agents").set(auth(userId))).body.data as Array<{ key: string; state: string; waitingFor: string | null; lastRun: { summary: string } | null; pendingApprovals: number }>;
  const agent = async (key: string) => (await agents()).find((a) => a.key === key)!;

  it("starts READY, and says what each agent is waiting for instead of pretending to run", async () => {
    const list = await agents();
    expect(list.map((a) => a.key)).toEqual(["RESUME", "PROFILE", "JOB_DISCOVERY", "MATCHING", "SKILL_GAP", "CAREER_STRATEGY", "APPLICATION"]);
    expect(list.every((a) => a.state === "READY" && a.lastRun === null)).toBe(true);
    expect((await agent("MATCHING")).waitingFor).toMatch(/profile/i);
    const blocked = await request(built.app).post("/api/v1/agents/MATCHING/run").set(auth("u1"));
    expect(blocked.status).toBe(422);
    expect(built.db.prepare("SELECT COUNT(*) AS n FROM agent_runs").get()).toEqual({ n: 0 });
  });

  it("records real runs with real results", async () => {
    await request(built.app).post("/api/v1/profile").set(auth("u1")).send({ displayName: "Ada", yearsOfExperience: 5, skills: [{ name: "Go" }, { name: "Kubernetes" }] });
    const run = (await request(built.app).post("/api/v1/agents/MATCHING/run").set(auth("u1"))).body.data;
    expect(run).toMatchObject({ agent: "MATCHING", status: "COMPLETED", trigger: "USER" });
    expect(run.summary).toBe("Scored 2 roles: 1 high alignment, 0 good fit, 0 stretch.");
    expect((await agent("MATCHING")).state).toBe("COMPLETED");

    const discovery = (await request(built.app).post("/api/v1/agents/JOB_DISCOVERY/run").set(auth("u1"))).body.data;
    expect(discovery.summary).toBe("Scanned the catalog: 2 active postings.");
    built.repositories.jobPosting.upsert(makeJob({ id: "j3", title: "SRE", company: "Quiet", updatedAt: "2027-01-01T00:00:00.000Z" }));
    const again = (await request(built.app).post("/api/v1/agents/JOB_DISCOVERY/run").set(auth("u1"))).body.data;
    expect(again.summary).toBe("1 new or updated posting since the last scan (3 active).");
    expect(again.details.newJobIds).toEqual(["j3"]);
  });

  it("refresh runs only the agents that can run and haven't recently", async () => {
    const first = (await request(built.app).post("/api/v1/agents/refresh").set(auth("u1"))).body.data;
    expect(first.map((r: { agent: string }) => r.agent)).toEqual(["PROFILE", "JOB_DISCOVERY"]);
    expect(first.every((r: { trigger: string }) => r.trigger === "AUTO")).toBe(true);
    const second = (await request(built.app).post("/api/v1/agents/refresh").set(auth("u1"))).body.data;
    expect(second).toEqual([]);
  });

  it("proposes pipeline changes for approval and only acts once approved", async () => {
    await request(built.app).post("/api/v1/profile").set(auth("u1")).send({ displayName: "Ada", yearsOfExperience: 5, contact: { email: "ada@example.com" }, skills: [{ name: "Go" }, { name: "Kubernetes" }] });
    await request(built.app).post("/api/v1/resumes").set(auth("u1")).set("Content-Type", "application/pdf").send(makePdf(RESUME_LINES));

    const run = (await request(built.app).post("/api/v1/agents/APPLICATION/run").set(auth("u1"))).body.data;
    expect(run.status).toBe("NEEDS_APPROVAL");
    expect((await agent("APPLICATION")).state).toBe("NEEDS_APPROVAL");
    expect(built.db.prepare("SELECT COUNT(*) AS n FROM job_applications").get()).toEqual({ n: 0 });

    const [proposal] = (await request(built.app).get("/api/v1/approvals").set(auth("u1"))).body.data;
    expect(proposal).toMatchObject({ kind: "SAVE_ROLE", title: "Save Platform Engineer at Halcyon", status: "PENDING" });
    expect(proposal.why[1]).toBe("You have every required skill: Go and Kubernetes");
    expect(proposal.what[1]).toMatch(/Nothing is sent to Halcyon/);
    expect(proposal.needs).toEqual(["Answer: What is your notice period?", "Answer: Are you legally authorized to work in the European Union?"]);

    // Another user can't see or decide it.
    expect((await request(built.app).get("/api/v1/approvals").set(auth("u2"))).body.data).toEqual([]);
    expect((await request(built.app).post(`/api/v1/approvals/${proposal.id}/approve`).set(auth("u2"))).status).toBe(404);

    const approved = (await request(built.app).post(`/api/v1/approvals/${proposal.id}/approve`).set(auth("u1"))).body.data;
    expect(approved).toMatchObject({ status: "APPROVED", result: { created: true } });
    const app = (await request(built.app).get(`/api/v1/applications/${approved.result.applicationId}`).set(auth("u1"))).body.data.application;
    expect(app).toMatchObject({ jobPostingId: "j1", status: "PLANNED" });
    expect((await request(built.app).post(`/api/v1/approvals/${proposal.id}/approve`).set(auth("u1"))).status).toBe(409);
    expect((await agent("APPLICATION")).state).toBe("COMPLETED");

    // The same role is never proposed twice.
    const rerun = (await request(built.app).post("/api/v1/agents/APPLICATION/run").set(auth("u1"))).body.data;
    expect(rerun).toMatchObject({ status: "COMPLETED", summary: "No new high-alignment roles to propose." });
  });

  it("rejecting records the decision and changes nothing", async () => {
    await request(built.app).post("/api/v1/profile").set(auth("u1")).send({ displayName: "Ada", yearsOfExperience: 5, skills: [{ name: "Go" }, { name: "Kubernetes" }] });
    await request(built.app).post("/api/v1/resumes").set(auth("u1")).set("Content-Type", "application/pdf").send(makePdf(RESUME_LINES));
    await request(built.app).post("/api/v1/agents/APPLICATION/run").set(auth("u1"));
    const [proposal] = (await request(built.app).get("/api/v1/approvals").set(auth("u1"))).body.data;
    const rejected = (await request(built.app).post(`/api/v1/approvals/${proposal.id}/reject`).set(auth("u1"))).body.data;
    expect(rejected.status).toBe("REJECTED");
    expect(built.db.prepare("SELECT COUNT(*) AS n FROM job_applications").get()).toEqual({ n: 0 });
    expect((await request(built.app).get("/api/v1/approvals?status=REJECTED").set(auth("u1"))).body.data).toHaveLength(1);
  });
});
