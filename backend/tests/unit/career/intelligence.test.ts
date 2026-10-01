import { describe, expect, it } from "vitest";
import { buildRecommendations, roleFamily } from "../../../src/services/recommendations/recommendationService";
import { applicationReadiness, profileReadiness } from "../../../src/services/readiness/readinessService";
import { nextActions } from "../../../src/services/nextActions/nextActionService";
import { emptyContact, emptyLinks, emptyPreferences, UserProfile } from "../../../src/domain/profile/types";
import { JobApplication } from "../../../src/domain/applications/types";
import { Resume } from "../../../src/domain/resumes/types";
import { makeJob, makeProfile } from "../../fixtures";

const NOW = new Date("2026-09-20T12:00:00.000Z");

const jobs = [
  makeJob({ id: "platform", title: "Senior Platform Engineer", company: "Halcyon", location: "Remote", requiredSkills: ["Go", "Kubernetes"], preferredSkills: ["Terraform"], minExperienceYears: 5 }),
  makeJob({ id: "platform-2", title: "Platform Engineer", company: "Coldframe", location: "Munich", requiredSkills: ["Go", "Linux"], preferredSkills: [], minExperienceYears: 3 }),
  makeJob({ id: "data", title: "Data Engineer", company: "Tidewater", location: "Amsterdam", requiredSkills: ["Python", "Spark", "SQL"], preferredSkills: [], minExperienceYears: 3 }),
  makeJob({ id: "ml", title: "ML Engineer", company: "Parallax", location: "Remote", requiredSkills: ["Python", "PyTorch", "Spark"], preferredSkills: [], minExperienceYears: 3 }),
  makeJob({ id: "mobile", title: "Mobile Engineer", company: "Kestrel", location: "Barcelona", requiredSkills: ["Kotlin", "Swift"], preferredSkills: [], minExperienceYears: 3 }),
];

const profile = makeProfile({ skills: ["Go", "Kubernetes", "Postgres", "Python", "SQL", "Linux"], experienceYears: 6, preferredLocations: [], targetRoles: ["Platform Engineer"] });

function app(overrides: Partial<JobApplication>): JobApplication {
  return {
    id: "app-1",
    userId: "user-1",
    companyName: "Halcyon",
    companyWebsite: null,
    industry: null,
    jobTitle: "Senior Platform Engineer",
    jobDescription: null,
    jobLocation: null,
    employmentType: null,
    workArrangement: null,
    salary: { min: null, max: null, currency: null },
    jobUrl: null,
    jobPostingId: "platform",
    sourceMatchId: null,
    origin: "JOB_POSTING",
    source: null,
    status: "APPLIED",
    archivedFromStatus: null,
    priority: "MEDIUM",
    tags: [],
    notes: null,
    contacts: [],
    documents: [],
    appliedAt: "2026-09-01T00:00:00.000Z",
    lastActivityAt: "2026-09-01T00:00:00.000Z",
    version: 1,
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("buildRecommendations", () => {
  const recs = buildRecommendations({ profile, memory: null, jobs, applications: [], interests: [] });
  const section = (key: string) => recs.sections.find((s) => s.key === key)!.items.map((i) => i.job.id);

  it("sorts roles into sections by the deterministic match score", () => {
    // platform-2 lists no preferred skills, so the user covers everything it asks for.
    expect(section("HIGH_ALIGNMENT")).toEqual(["platform-2", "platform"]);
    // One required gap (Spark) still reads as a good fit; meeting a third of the requirements doesn't.
    expect(section("GOOD_FIT")).toEqual(["data"]);
    expect(section("SKILL_BUILDING")).toEqual(["ml"]);
    // Nothing the user can reach is hidden — only roles they meet none of the requirements for.
    expect(recs.basis.belowThreshold).toBe(1);
    expect(recs.top.map((t) => t.job.id)).toEqual(["platform-2", "platform", "data"]);
    // Same inputs, same output.
    expect(buildRecommendations({ profile, memory: null, jobs, applications: [], interests: [] })).toEqual(recs);
  });

  it("explains each recommendation from the comparison itself", () => {
    const platform = recs.top.find((t) => t.job.id === "platform")!;
    expect(platform.gaps).toEqual([]);
    expect(platform.reasons).toEqual([
      "You have every required skill: Go and Kubernetes",
      "Matches your target role “Platform Engineer”",
      "Your 6 years meet the 5-year minimum",
    ]);
    const data = recs.sections.flatMap((s) => s.items).find((i) => i.job.id === "data")!;
    expect(data.gaps).toEqual(["Missing required: Spark"]);
  });

  it("names a career direction with its evidence, and the gaps that unlock most roles", () => {
    expect(recs.direction).toMatchObject({ role: "Platform Engineer", alignedRoles: 2 });
    expect(recs.direction!.evidence[0]).toMatch(/^2 of your \d aligned roles are Platform Engineer roles/);
    expect(recs.direction!.evidence).toContain("Consistent with your target role “Platform Engineer”");
    expect(recs.skillGaps[0]).toMatchObject({ skill: "Spark", roles: 2 });
  });

  it("moves roles the user already acted on into Saved / Already applied", () => {
    const withApps = buildRecommendations({
      profile,
      memory: null,
      jobs,
      applications: [app({ id: "a1", jobPostingId: "platform", status: "APPLIED" }), app({ id: "a2", jobPostingId: "data", status: "PLANNED" })],
      interests: [],
    });
    const ids = (key: string) => withApps.sections.find((s) => s.key === key)!.items.map((i) => i.job.id);
    expect(ids("APPLIED")).toEqual(["platform"]);
    expect(ids("SAVED")).toEqual(["data"]);
    expect(ids("HIGH_ALIGNMENT")).toEqual(["platform-2"]);
  });

  it("flags entry-level roles for experienced people instead of ranking them as top fits", () => {
    const junior = makeJob({ id: "junior", title: "Junior Platform Engineer", company: "Pebble", requiredSkills: ["Go"], preferredSkills: [], minExperienceYears: 0 });
    const r = buildRecommendations({ profile, memory: null, jobs: [...jobs, junior], applications: [], interests: [] });
    const item = r.sections.flatMap((s) => s.items).find((i) => i.job.id === "junior")!;
    expect(item).toMatchObject({ belowLevel: true, section: "GOOD_FIT" });
    expect(item.gaps).toContain("Entry-level role — your profile says 6 years");
    expect(r.top.map((t) => t.job.id)).not.toContain("junior");
  });

  it("picks the direction by the strength of a family's best roles, not by how many postings it has", () => {
    const many = [1, 2, 3, 4].map((n) =>
      makeJob({ id: `be-${n}`, title: "Backend Engineer", company: `Co${n}`, requiredSkills: ["Python", "SQL"], preferredSkills: ["Spark"], minExperienceYears: 3 })
    );
    const r = buildRecommendations({ profile, memory: null, jobs: [...jobs, ...many], applications: [], interests: [] });
    // Four good backend roles outnumber two excellent platform roles — and by sum they'd win.
    const backend = r.sections.flatMap((s) => s.items).filter((i) => i.job.id.startsWith("be-"));
    expect(backend.every((i) => i.score >= 60)).toBe(true);
    expect(backend.reduce((n, i) => n + i.score, 0)).toBeGreaterThan(r.sections.flatMap((s) => s.items).filter((i) => i.job.title.includes("Platform")).reduce((n, i) => n + i.score, 0));
    expect(r.direction!.role).toBe("Platform Engineer");
  });

  it("groups titles into role families", () => {
    expect(roleFamily("Staff Backend Engineer, Payments (Contract)")).toBe("Backend Engineer");
    expect(roleFamily("Senior Platform Engineer")).toBe("Platform Engineer");
  });
});

function userProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "p",
    userId: "u",
    displayName: "Ada",
    professionalSummary: null,
    currentRole: null,
    employmentStatus: null,
    industry: null,
    seniority: null,
    yearsOfExperience: null,
    location: { country: null, state: null, city: null },
    timezone: null,
    skills: [],
    education: [],
    experience: [],
    certifications: [],
    careerGoals: [],
    preferences: emptyPreferences(),
    contact: emptyContact(),
    links: emptyLinks(),
    projects: [],
    achievements: [],
    interests: [],
    status: "INCOMPLETE",
    version: 1,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

const resume = (overrides: Partial<Resume> = {}): Resume => ({
  id: "r1",
  userId: "u",
  label: "CV",
  fileName: "cv.pdf",
  fileType: "PDF",
  mimeType: "application/pdf",
  sizeBytes: 10,
  sha256: "x",
  isPrimary: true,
  extractionStatus: "EXTRACTED",
  extraction: null,
  text: "x",
  reviewStatus: "PENDING",
  appliedToProfileAt: null,
  version: 1,
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
  deletedAt: null,
  ...overrides,
});

describe("readiness", () => {
  it("is a checklist ratio, never an invented number", () => {
    const empty = profileReadiness({ profile: null, accountEmail: null, resumes: [], answers: [], memoryTargetRoles: [] });
    expect(empty).toMatchObject({ score: 0, met: 0, total: 10 });
    const some = profileReadiness({
      profile: userProfile({ currentRole: "Engineer", skills: ["a", "b", "c", "d", "e"].map((name) => ({ name, category: null, proficiency: null, verified: false })) }),
      accountEmail: null,
      resumes: [resume({ reviewStatus: "APPLIED" })],
      answers: [],
      memoryTargetRoles: ["Platform Engineer"],
    });
    expect(some.met).toBe(4);
    expect(some.score).toBe(40);
    expect(some.checks.find((c) => c.key === "target_roles")).toMatchObject({ met: true, detail: "Platform Engineer" });
  });

  it("uses the account email when the profile has none, and needs a readable primary resume", () => {
    const r = applicationReadiness({ profile: userProfile(), accountEmail: "ada@example.com", resumes: [resume({ extractionStatus: "NO_TEXT" })], answers: [], memoryTargetRoles: [] });
    expect(r.checks.find((c) => c.key === "email")).toMatchObject({ met: true, detail: "ada@example.com" });
    expect(r.checks.find((c) => c.key === "primary_resume")).toMatchObject({ met: false });
  });
});

describe("nextActions", () => {
  const readiness = (ctx: Parameters<typeof profileReadiness>[0]) => ({ profileReadiness: profileReadiness(ctx), applicationReadiness: applicationReadiness(ctx) });
  const base = { profile: userProfile(), accountEmail: "a@b.co", resumes: [] as Resume[], answers: [], memoryTargetRoles: [] };

  it("asks a new user for their resume before anything else", () => {
    const actions = nextActions({ now: NOW, applications: [], openDeadlines: [], resumes: [], recommendations: null, ...readiness(base) });
    expect(actions[0]).toMatchObject({ kind: "UPLOAD_RESUME", href: "/app/profile#resume" });
  });

  it("puts overdue deadlines and offers first, and follows up on quiet applications", () => {
    const actions = nextActions({
      now: NOW,
      applications: [app({ id: "quiet", lastActivityAt: "2026-09-01T00:00:00.000Z" }), app({ id: "offer", status: "OFFER", jobPostingId: "x" })],
      openDeadlines: [
        {
          deadline: { id: "d1", applicationId: "other", userId: "u", type: "FOLLOW_UP", dueAt: "2026-09-18T00:00:00.000Z", notes: null, contactName: null, completedAt: null, createdAt: "", updatedAt: "" },
          companyName: "Acme",
          jobTitle: "SRE",
        },
      ],
      resumes: [resume({ reviewStatus: "APPLIED" })],
      recommendations: null,
      ...readiness({ ...base, resumes: [resume({ reviewStatus: "APPLIED" })] }),
    });
    expect(actions.map((a) => a.kind).slice(0, 3)).toEqual(["DEADLINE_OVERDUE", "OFFER_DECISION", "FOLLOW_UP"]);
    expect(actions[0]!.reason).toBe("It was due 2 days ago.");
    expect(actions[2]!.reason).toBe("No activity recorded for 19 days since you applied.");
  });

  it("recommends applying to the best unapplied match with its reason", () => {
    const recs = buildRecommendations({ profile, memory: null, jobs, applications: [], interests: [] });
    const actions = nextActions({ now: NOW, applications: [], openDeadlines: [], resumes: [resume({ reviewStatus: "APPLIED" })], recommendations: recs, ...readiness(base) });
    const apply = actions.find((a) => a.kind === "APPLY_TOP_MATCH")!;
    expect(apply).toMatchObject({ href: "/app/jobs/platform-2/apply", title: "Apply to Platform Engineer at Coldframe" });
    expect(apply.reason).toMatch(/^\d+ match — You have every required skill: Go and Linux\. 1 more high-alignment role waiting\.$/);
    expect(actions.find((a) => a.kind === "BUILD_SKILL")).toMatchObject({ title: "Build Spark" });
  });
});
