import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteUserProfileRepository } from "../../../src/repositories/sqlite/userProfileRepository";
import { SqliteMemoryItemRepository } from "../../../src/repositories/sqlite/memoryItemRepository";
import { SqliteMatchResultRepository } from "../../../src/repositories/sqlite/matchResultRepository";
import { SqliteJobApplicationRepository } from "../../../src/repositories/sqlite/jobApplicationRepository";
import { GetDashboardUseCase } from "../../../src/application/dashboard/getDashboardUseCase";
import { emptyPreferences, emptyContact, emptyLinks, UserProfile } from "../../../src/domain/profile/types";
import { MemoryItem } from "../../../src/domain/memory/types";
import { StoredMatch } from "../../../src/domain/matching/types";
import { makeApplication, makeDeadline, makeStatusChange } from "../applications/fixtures";

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "profile-1",
    userId: "user-1",
    displayName: "Ada",
    professionalSummary: null,
    currentRole: "Engineer",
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
    contact: emptyContact(), links: emptyLinks(), projects: [], achievements: [], interests: [],
    status: "INCOMPLETE",
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeGoalItem(overrides: Partial<MemoryItem> = {}): MemoryItem {
  return {
    id: "goal-1",
    userId: "user-1",
    category: "CAREER_GOALS",
    content: "Become a staff engineer",
    provenance: { sourceSubsystem: null, sourceRecordId: null, sourceTimestamp: null, createdBy: "USER" },
    confidence: "HIGH",
    visibility: "PRIVATE",
    status: "ACTIVE",
    supersededByItemId: null,
    version: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

function makeMatch(overrides: Partial<StoredMatch> = {}): StoredMatch {
  return {
    id: "match-1",
    userId: "user-1",
    jobId: "job-1",
    score: 85,
    matchedRequirements: [],
    missingRequirements: [],
    risks: [],
    recommendation: "STRONG_MATCH",
    confidence: "HIGH",
    provenance: {
      profileId: "profile-1",
      profileVersion: 1,
      profileUpdatedAt: "2026-01-01T00:00:00.000Z",
      memoryId: "memory:user-1",
      memoryVersion: 1,
      memoryUpdatedAt: "2026-01-01T00:00:00.000Z",
      jobId: "job-1",
      jobVersion: 1,
      jobUpdatedAt: "2026-01-01T00:00:00.000Z",
      algorithmVersion: "job-matching-v1",
      computedAt: "2026-01-01T00:00:00.000Z",
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("GetDashboardUseCase", () => {
  let db: Database.Database;
  let profiles: SqliteUserProfileRepository;
  let memories: SqliteMemoryItemRepository;
  let matches: SqliteMatchResultRepository;
  let applications: SqliteJobApplicationRepository;
  let useCase: GetDashboardUseCase;

  beforeEach(() => {
    db = createDatabase(":memory:");
    profiles = new SqliteUserProfileRepository(db);
    memories = new SqliteMemoryItemRepository(db);
    matches = new SqliteMatchResultRepository(db);
    applications = new SqliteJobApplicationRepository(db);
    useCase = new GetDashboardUseCase({
      userProfileRepository: profiles,
      memoryItemRepository: memories,
      matchResultRepository: matches,
      jobApplicationRepository: applications,
      clock: () => new Date("2026-06-15T12:00:00.000Z"),
    });
  });

  async function seedApplication(overrides: Parameters<typeof makeApplication>[0] = {}) {
    const app = makeApplication(overrides);
    await applications.create(app, makeStatusChange({ id: `h-${app.id}`, applicationId: app.id, userId: app.userId, toStatus: app.status }));
    return app;
  }

  afterEach(() => db.close());

  it("reports an EMPTY profile section and a HIGH-priority action when no profile exists", async () => {
    const dashboard = await useCase.execute("user-1");
    expect(dashboard.profile.status).toBe("EMPTY");
    expect(dashboard.profile.data).toBeNull();
    expect(dashboard.actions[0]).toMatchObject({ category: "PROFILE", priority: "HIGH" });
  });

  it("surfaces an OK profile section with completeness once a profile exists", async () => {
    await profiles.insert(makeProfile());
    const dashboard = await useCase.execute("user-1");
    expect(dashboard.profile.status).toBe("OK");
    expect(dashboard.profile.data?.displayName).toBe("Ada");
    expect(dashboard.profile.source).toBe("User Profile");
  });

  it("surfaces active career goals from Career Memory only", async () => {
    await memories.insert(makeGoalItem({ id: "g1", content: "Goal A" }));
    await memories.insert(makeGoalItem({ id: "g2", content: "Skill note", category: "SKILLS" }));
    await memories.insert(makeGoalItem({ id: "g3", content: "Goal B (deleted)", status: "DELETED" }));

    const dashboard = await useCase.execute("user-1");
    expect(dashboard.careerGoals.status).toBe("OK");
    expect(dashboard.careerGoals.data.map((g) => g.description)).toEqual(["Goal A"]);
    expect(dashboard.careerGoals.source).toBe("User Profile & Career Memory");
  });

  it("includes active goals set on the profile, so they aren't reported as missing", async () => {
    await profiles.insert(
      makeProfile({
        careerGoals: [
          { id: "pg1", description: "Lead a platform team", category: null, priority: "HIGH", status: "ACTIVE", targetDate: null },
          { id: "pg2", description: "Old goal", category: null, priority: null, status: "COMPLETED", targetDate: null },
        ],
      })
    );
    const dashboard = await useCase.execute("user-1");
    expect(dashboard.careerGoals.status).toBe("OK");
    expect(dashboard.careerGoals.data.map((g) => g.description)).toEqual(["Lead a platform team"]);
    expect(dashboard.actions.some((a) => a.category === "CAREER_GOALS")).toBe(false);
  });

  it("never returns another user's career goals", async () => {
    await memories.insert(makeGoalItem({ id: "g1", userId: "user-a", content: "Alice's goal" }));
    await memories.insert(makeGoalItem({ id: "g2", userId: "user-b", content: "Bob's goal" }));

    const dashboardA = await useCase.execute("user-a");
    expect(dashboardA.careerGoals.data.map((g) => g.description)).toEqual(["Alice's goal"]);
  });

  it("surfaces recent recommendations from Job Matching, most recent first, capped at 5", async () => {
    for (let i = 1; i <= 7; i++) {
      await matches.save(makeMatch({ id: `m${i}`, createdAt: `2026-01-0${i}T00:00:00.000Z` }));
    }
    const dashboard = await useCase.execute("user-1");
    expect(dashboard.recommendations.data).toHaveLength(5);
    expect(dashboard.recommendations.data[0]!.matchId).toBe("m7");
    expect(dashboard.recommendations.source).toBe("Job Recommendation Engine");
  });

  it("marks Interviews, AI Coaching, and Notifications as NOT_AVAILABLE", async () => {
    const dashboard = await useCase.execute("user-1");
    expect(dashboard.interviews.status).toBe("NOT_AVAILABLE");
    expect(dashboard.aiCoaching.status).toBe("NOT_AVAILABLE");
    expect(dashboard.notifications.status).toBe("NOT_AVAILABLE");
  });

  it("reports an EMPTY applications section, sourced from the Job Application Manager, when none are tracked", async () => {
    const dashboard = await useCase.execute("user-1");
    expect(dashboard.applications.status).toBe("EMPTY");
    expect(dashboard.applications.source).toBe("Job Application Manager");
    expect(dashboard.applications.data.total).toBe(0);
  });

  it("summarizes the user's applications by pipeline stage", async () => {
    await seedApplication({ id: "a1", status: "APPLIED" });
    await seedApplication({ id: "a2", status: "INTERVIEWING" });
    await seedApplication({ id: "a3", status: "OFFER" });
    await seedApplication({ id: "a4", status: "REJECTED" });
    await seedApplication({ id: "a5", status: "PLANNED" });

    const { applications: section } = await useCase.execute("user-1");
    expect(section.status).toBe("OK");
    expect(section.data).toMatchObject({
      total: 5,
      active: 4,
      awaitingResponse: 1,
      interviewing: 1,
      openOffers: 1,
      rejected: 1,
    });
  });

  it("lists open deadlines soonest-first, flags overdue ones, and raises matching actions", async () => {
    await seedApplication({ id: "a1", companyName: "Acme", jobTitle: "Backend Engineer" });
    // now = 2026-06-15T12:00Z
    await applications.addDeadline(makeDeadline({ id: "d-overdue", applicationId: "a1", dueAt: "2026-06-14T12:00:00.000Z" }));
    await applications.addDeadline(makeDeadline({ id: "d-soon", applicationId: "a1", dueAt: "2026-06-16T12:00:00.000Z" }));
    await applications.addDeadline(makeDeadline({ id: "d-later", applicationId: "a1", dueAt: "2026-07-01T12:00:00.000Z" }));
    await applications.addDeadline(
      makeDeadline({ id: "d-done", applicationId: "a1", dueAt: "2026-06-13T12:00:00.000Z", completedAt: "2026-06-13T10:00:00.000Z" })
    );

    const dashboard = await useCase.execute("user-1");
    const data = dashboard.applications.data;
    expect(data.overdueDeadlines).toBe(1);
    expect(data.deadlinesDueSoon).toBe(1);
    expect(data.upcomingDeadlines.map((d) => [d.deadlineId, d.state])).toEqual([
      ["d-overdue", "OVERDUE"],
      ["d-soon", "UPCOMING"],
      ["d-later", "UPCOMING"],
    ]);
    expect(data.upcomingDeadlines[0]).toMatchObject({ companyName: "Acme", jobTitle: "Backend Engineer" });

    expect(dashboard.actions[0]).toMatchObject({ category: "APPLICATIONS", priority: "HIGH" });
    expect(dashboard.actions.some((a) => a.category === "APPLICATIONS" && a.priority === "MEDIUM")).toBe(true);
  });

  it("ignores deadlines on archived or deleted applications", async () => {
    await seedApplication({ id: "archived", status: "ARCHIVED", archivedFromStatus: "APPLIED" });
    await seedApplication({ id: "deleted", deletedAt: "2026-06-01T00:00:00.000Z" });
    await applications.addDeadline(makeDeadline({ id: "d1", applicationId: "archived", dueAt: "2026-06-14T00:00:00.000Z" }));
    await applications.addDeadline(makeDeadline({ id: "d2", applicationId: "deleted", dueAt: "2026-06-14T00:00:00.000Z" }));

    const { applications: section } = await useCase.execute("user-1");
    expect(section.data.overdueDeadlines).toBe(0);
    expect(section.data.upcomingDeadlines).toEqual([]);
    expect(section.data.total).toBe(1); // the archived one still counts; the deleted one is gone
  });

  it("never includes another user's applications", async () => {
    await seedApplication({ id: "mine", userId: "user-1" });
    await seedApplication({ id: "theirs", userId: "user-2" });
    await applications.addDeadline(makeDeadline({ id: "d-theirs", applicationId: "theirs", userId: "user-2" }));

    const { applications: section } = await useCase.execute("user-1");
    expect(section.data.total).toBe(1);
    expect(section.data.upcomingDeadlines).toEqual([]);
  });

  it("stamps generatedAt from the injected clock", async () => {
    const dashboard = await useCase.execute("user-1");
    expect(dashboard.generatedAt).toBe("2026-06-15T12:00:00.000Z");
  });
});
