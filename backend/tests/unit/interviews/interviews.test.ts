import { describe, expect, it } from "vitest";
import { buildPlan, PlanContext } from "../../../src/services/interviews/planService";
import { checkAnswer } from "../../../src/services/interviews/feedbackService";

const ctx = (overrides: Partial<PlanContext> = {}): PlanContext => ({
  company: "Halcyon Grid",
  role: "Platform Engineer",
  interviewType: "MIXED",
  requiredSkills: ["Go", "Kubernetes", "Terraform"],
  preferredSkills: [],
  profile: {
    skills: ["Go", "K8s", "PostgreSQL"],
    experience: [{ role: "Senior Engineer", organization: "Northwind" }],
    projects: [{ name: "Tracewell" }],
    achievements: ["Cut deploy time from 25 to 6 minutes"],
  },
  ...overrides,
});

describe("buildPlan", () => {
  it("builds topics from the posting, the profile and the interview type — each with its source", () => {
    const { topics } = buildPlan(ctx());
    const byKey = Object.fromEntries(topics.map((t) => [t.key, t]));
    expect(byKey["skill:go"]).toMatchObject({ source: "JOB_POSTING", inProfile: true });
    // "K8s" on the profile counts as Kubernetes.
    expect(byKey["skill:kubernetes"]).toMatchObject({ inProfile: true });
    expect(byKey["skill:terraform"]).toMatchObject({ inProfile: false });
    expect(byKey["skill:terraform"]!.reason).toMatch(/isn't on your profile/);
    expect(byKey["experience"]).toMatchObject({ source: "PROFILE" });
    expect(byKey["company"]).toMatchObject({ source: "COMPANY", title: "Why Halcyon Grid" });
    expect(Object.keys(byKey)).toEqual(expect.arrayContaining(["behavioral", "system_design", "coding", "screening"]));
  });

  it("only asks about experience the user actually has, and never claims facts about the company", () => {
    const { questions } = buildPlan(ctx());
    const fromProfile = questions.filter((q) => q.source === "PROFILE").map((q) => q.text);
    expect(fromProfile).toEqual([
      "Walk me through your work as Senior Engineer at Northwind. What did you own?",
      "Tell me about Tracewell: what was your part, and what would you do differently?",
      "Your profile mentions “Cut deploy time from 25 to 6 minutes”. How did you achieve it?",
    ]);
    const company = questions.find((q) => q.source === "COMPANY")!;
    expect(company.hint).toMatch(/no verified information about Halcyon Grid/);
    // A gap gets an honest question, not depth questions.
    expect(questions.filter((q) => q.topicKey === "skill:terraform").map((q) => q.text)).toEqual([expect.stringMatching(/^Terraform isn't on your profile/)]);
  });

  it("follows the interview type and works without a profile", () => {
    const behavioral = buildPlan(ctx({ interviewType: "BEHAVIORAL", profile: null }));
    expect(behavioral.topics.map((t) => t.key)).toEqual(["screening", "company", "behavioral"]);
    const coding = buildPlan(ctx({ interviewType: "CODING" }));
    expect(coding.topics.map((t) => t.kind)).toEqual(["COMPANY", "EXPERIENCE", "CODING"]);
    // Deterministic.
    expect(buildPlan(ctx())).toEqual(buildPlan(ctx()));
  });
});

describe("checkAnswer (rule-based structure check)", () => {
  const star =
    "At my last company our deploys took 25 minutes and the team was losing hours every week. I was asked to fix it. I designed a parallel pipeline, I migrated our builds to cached layers and I set up canary releases with automatic rollback, working with two other engineers and our SRE lead over about six weeks of focused effort. As a result deploys dropped to 6 minutes and we shipped three times as often, which also reduced incidents caused by rushed releases by 40% across the quarter.";

  it("recognises a complete STAR story with a measurable result", () => {
    const f = checkAnswer(star, { kind: "BEHAVIORAL" });
    expect(f.method).toBe("structure-check-v1");
    expect(f.checks.map((c) => [c.key, c.status])).toEqual([
      ["length", "GOOD"],
      ["star", "GOOD"],
      ["numbers", "GOOD"],
      ["ownership", "GOOD"],
    ]);
  });

  it("says what's missing instead of scoring", () => {
    const f = checkAnswer("We worked hard and we did a lot of things together as a team and we were happy.", { kind: "BEHAVIORAL" });
    const status = Object.fromEntries(f.checks.map((c) => [c.key, c.status]));
    expect(status).toEqual({ length: "IMPROVE", star: "IMPROVE", numbers: "IMPROVE", ownership: "IMPROVE" });
    expect(f.checks.find((c) => c.key === "star")!.detail).toMatch(/Couldn't find/);
  });

  it("checks skill, coding and design answers for their own essentials", () => {
    const skill = checkAnswer("I used it for queues; the trade-off is operational cost.", { kind: "SKILL", skill: "Kafka" });
    expect(skill.checks.find((c) => c.key === "skill")!.status).toBe("IMPROVE");
    expect(skill.checks.find((c) => c.key === "tradeoffs")!.status).toBe("GOOD");
    const coding = checkAnswer("Use a hash map of counts, then scan again. O(n) time, handles the empty string.", { kind: "CODING" });
    expect(coding.checks.filter((c) => c.status === "GOOD").map((c) => c.key)).toEqual(["complexity", "edges"]);
    const design = checkAnswer("Store short codes in a database table keyed by code.", { kind: "SYSTEM_DESIGN" });
    expect(design.checks.find((c) => c.key === "coverage")!.detail).toMatch(/requirements, API, scaling, failure modes/);
  });
});
