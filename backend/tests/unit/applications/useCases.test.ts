import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteJobApplicationRepository } from "../../../src/repositories/sqlite/jobApplicationRepository";
import { SqliteJobPostingRepository } from "../../../src/repositories/sqlite/jobPostingRepository";
import { SqliteMatchResultRepository } from "../../../src/repositories/sqlite/matchResultRepository";
import { SqliteAuditEventRepository } from "../../../src/repositories/sqlite/auditEventRepository";
import { ApplicationDeps } from "../../../src/application/applications/deps";
import { CreateApplicationUseCase } from "../../../src/application/applications/createApplicationUseCase";
import { GetApplicationUseCase } from "../../../src/application/applications/getApplicationUseCase";
import { UpdateApplicationUseCase } from "../../../src/application/applications/updateApplicationUseCase";
import { ChangeApplicationStatusUseCase } from "../../../src/application/applications/changeApplicationStatusUseCase";
import { DeleteApplicationUseCase } from "../../../src/application/applications/deleteApplicationUseCase";
import { AddApplicationActivityUseCase } from "../../../src/application/applications/activityUseCases";
import {
  AddApplicationDeadlineUseCase,
  UpdateApplicationDeadlineUseCase,
} from "../../../src/application/applications/deadlineUseCases";
import { ListApplicationsUseCase, parseApplicationListQuery } from "../../../src/application/applications/listApplicationsUseCase";
import { GetApplicationAnalyticsUseCase } from "../../../src/application/applications/getApplicationAnalyticsUseCase";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/common/errors";
import { makeJob } from "../../fixtures";

const NOW = new Date("2026-06-15T12:00:00.000Z");

describe("Job Application Manager use cases", () => {
  let db: Database.Database;
  let deps: ApplicationDeps;
  let jobs: SqliteJobPostingRepository;
  let matches: SqliteMatchResultRepository;
  let now: Date;

  beforeEach(() => {
    db = createDatabase(":memory:");
    let counter = 0;
    now = NOW;
    jobs = new SqliteJobPostingRepository(db);
    matches = new SqliteMatchResultRepository(db);
    deps = {
      jobApplicationRepository: new SqliteJobApplicationRepository(db),
      jobPostingRepository: jobs,
      matchResultRepository: matches,
      auditEventRepository: new SqliteAuditEventRepository(db),
      clock: () => now,
      idGenerator: () => `id-${++counter}`,
    };
  });

  afterEach(() => db.close());

  const create = (userId: string, input: unknown) => new CreateApplicationUseCase(deps).execute(userId, input);
  const changeStatus = (userId: string, id: string, input: unknown) => new ChangeApplicationStatusUseCase(deps).execute(userId, id, input);
  const auditTypes = () =>
    (db.prepare("SELECT event_type FROM audit_events ORDER BY rowid").all() as Array<{ event_type: string }>).map((r) => r.event_type);

  describe("CreateApplicationUseCase", () => {
    it("creates a manual application owned by the caller, defaulting to PLANNED / MEDIUM", async () => {
      const app = await create("user-1", { companyName: "Acme", jobTitle: "Backend Engineer" });
      expect(app).toMatchObject({ userId: "user-1", origin: "MANUAL", status: "PLANNED", priority: "MEDIUM", version: 1 });
      expect(auditTypes()).toEqual(["APPLICATION_CREATED"]);
    });

    it("requires at least a company or a job title", async () => {
      await expect(create("user-1", { notes: "just a thought" })).rejects.toThrow("companyName or jobTitle is required");
    });

    it("does not invent a submission date when logging an already-applied application", async () => {
      const app = await create("user-1", { companyName: "Acme", status: "APPLIED" });
      expect(app.appliedAt).toBeNull();
    });

    it("refuses a submission date on an application that hasn't been submitted", async () => {
      await expect(create("user-1", { companyName: "Acme", appliedAt: "2026-06-01" })).rejects.toThrow(
        "appliedAt cannot be set while the application is PLANNED"
      );
    });

    it("snapshots job posting details, normalizing the free-form employment type", async () => {
      jobs.upsert(makeJob({ id: "job-1", company: "Acme", title: "Platform Engineer", employmentType: "full-time" }));
      const app = await create("user-1", { jobPostingId: "job-1" });
      expect(app).toMatchObject({
        origin: "JOB_POSTING",
        jobPostingId: "job-1",
        companyName: "Acme",
        jobTitle: "Platform Engineer",
        employmentType: "FULL_TIME",
      });
    });

    it("lets values the user typed override the posting snapshot", async () => {
      jobs.upsert(makeJob({ id: "job-1", title: "Engineer II" }));
      const app = await create("user-1", { jobPostingId: "job-1", jobTitle: "Senior Engineer" });
      expect(app.jobTitle).toBe("Senior Engineer");
    });

    it("returns 404 for an unknown job posting", async () => {
      await expect(create("user-1", { jobPostingId: "nope" })).rejects.toThrow(NotFoundError);
    });

    it("creates from the caller's own recommendation, keeping a reference to it", async () => {
      jobs.upsert(makeJob({ id: "job-1" }));
      await matches.save({
        id: "match-1",
        userId: "user-1",
        jobId: "job-1",
        score: 80,
        matchedRequirements: [],
        missingRequirements: [],
        risks: [],
        recommendation: "STRONG_MATCH",
        confidence: "HIGH",
        provenance: {
          profileId: "p",
          profileVersion: 1,
          profileUpdatedAt: NOW.toISOString(),
          memoryId: "m",
          memoryVersion: 1,
          memoryUpdatedAt: NOW.toISOString(),
          jobId: "job-1",
          jobVersion: 1,
          jobUpdatedAt: NOW.toISOString(),
          algorithmVersion: "v1",
          computedAt: NOW.toISOString(),
        },
        createdAt: NOW.toISOString(),
      });

      const app = await create("user-1", { matchId: "match-1" });
      expect(app).toMatchObject({ origin: "RECOMMENDATION", sourceMatchId: "match-1", jobPostingId: "job-1" });

      // Someone else's recommendation is indistinguishable from a missing one.
      await expect(create("user-2", { matchId: "match-1" })).rejects.toThrow(NotFoundError);
    });

    it("refuses a match from another posting when the client names the job it is applying to", async () => {
      // Regression: a stale match from job A was sent while the user was on job B.
      jobs.upsert(makeJob({ id: "job-a", company: "Alpha", title: "Platform Engineer" }));
      jobs.upsert(makeJob({ id: "job-b", company: "Beta", title: "Data Engineer" }));
      await matches.save({
        id: "match-a",
        userId: "user-1",
        jobId: "job-a",
        score: 80,
        matchedRequirements: [],
        missingRequirements: [],
        risks: [],
        recommendation: "STRONG_MATCH",
        confidence: "HIGH",
        provenance: {
          profileId: "p",
          profileVersion: 1,
          profileUpdatedAt: NOW.toISOString(),
          memoryId: "m",
          memoryVersion: 1,
          memoryUpdatedAt: NOW.toISOString(),
          jobId: "job-a",
          jobVersion: 1,
          jobUpdatedAt: NOW.toISOString(),
          algorithmVersion: "v1",
          computedAt: NOW.toISOString(),
        },
        createdAt: NOW.toISOString(),
      });

      const wrong = create("user-1", { jobPostingId: "job-b", matchId: "match-a" });
      await expect(wrong).rejects.toThrow(ValidationError);
      await wrong.catch((err: ValidationError) => expect(err.details).toEqual({ jobPostingId: "job-b", matchJobPostingId: "job-a" }));
      expect(db.prepare("SELECT COUNT(*) AS n FROM job_applications").get()).toEqual({ n: 0 });

      const right = await create("user-1", { jobPostingId: "job-a", matchId: "match-a" });
      expect(right).toMatchObject({ jobPostingId: "job-a", sourceMatchId: "match-a", companyName: "Alpha", jobTitle: "Platform Engineer" });
    });

    it("refuses an exact duplicate, pointing at the existing application", async () => {
      const first = await create("user-1", { companyName: "Acme", jobTitle: "Backend Engineer" });
      const attempt = create("user-1", { companyName: " acme ", jobTitle: "BACKEND ENGINEER" });
      await expect(attempt).rejects.toThrow(ConflictError);
      await attempt.catch((err: ConflictError) => expect(err.details).toEqual({ existingApplicationId: first.id }));
    });

    it("allows a deliberate duplicate, and doesn't treat another user's application as a duplicate", async () => {
      await create("user-1", { companyName: "Acme", jobTitle: "Backend Engineer" });
      await expect(create("user-1", { companyName: "Acme", jobTitle: "Backend Engineer", allowDuplicate: true })).resolves.toBeDefined();
      await expect(create("user-2", { companyName: "Acme", jobTitle: "Backend Engineer" })).resolves.toBeDefined();
    });
  });

  describe("UpdateApplicationUseCase", () => {
    it("changes only the provided fields and bumps the version", async () => {
      const app = await create("user-1", { companyName: "Acme", jobTitle: "Engineer", notes: "keep me" });
      const updated = await new UpdateApplicationUseCase(deps).execute("user-1", app.id, { priority: "HIGH" });
      expect(updated).toMatchObject({ priority: "HIGH", notes: "keep me", companyName: "Acme", version: 2 });
    });

    it("rejects a stale version with the current one in the error details", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      const useCase = new UpdateApplicationUseCase(deps);
      await useCase.execute("user-1", app.id, { notes: "first", version: 1 });
      const attempt = useCase.execute("user-1", app.id, { notes: "second", version: 1 });
      await expect(attempt).rejects.toThrow(ConflictError);
      await attempt.catch((err: ConflictError) => expect(err.details).toEqual({ currentVersion: 2 }));
    });

    it("won't let an edit leave the application with neither company nor title", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await expect(new UpdateApplicationUseCase(deps).execute("user-1", app.id, { companyName: null })).rejects.toThrow(
        "companyName or jobTitle is required"
      );
    });

    it("treats archived applications as read-only", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await changeStatus("user-1", app.id, { status: "ARCHIVED" });
      await expect(new UpdateApplicationUseCase(deps).execute("user-1", app.id, { notes: "x" })).rejects.toThrow(/read-only/);
    });

    it("returns 404 for another user's application (IDOR)", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await expect(new UpdateApplicationUseCase(deps).execute("user-2", app.id, { notes: "hijack" })).rejects.toThrow(NotFoundError);
    });

    it("audits field names only, never the values", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await new UpdateApplicationUseCase(deps).execute("user-1", app.id, { notes: "private salary expectations" });
      const row = db.prepare("SELECT metadata FROM audit_events WHERE event_type = 'APPLICATION_UPDATED'").get() as { metadata: string };
      expect(row.metadata).toContain("notes");
      expect(row.metadata).not.toContain("private salary expectations");
    });
  });

  describe("ChangeApplicationStatusUseCase", () => {
    it("records each change in history with its source and actor", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await changeStatus("user-1", app.id, { status: "APPLIED" });
      await changeStatus("user-1", app.id, { status: "INTERVIEWING", note: "Recruiter called" });

      const detail = await new GetApplicationUseCase(deps).execute("user-1", app.id);
      expect(detail.statusHistory.map((h) => [h.fromStatus, h.toStatus])).toEqual([
        [null, "PLANNED"],
        ["PLANNED", "APPLIED"],
        ["APPLIED", "INTERVIEWING"],
      ]);
      expect(detail.statusHistory[2]).toMatchObject({ source: "USER", actorUserId: "user-1", note: "Recruiter called" });
      expect(detail.allowedNextStatuses).toEqual(["OFFER", "REJECTED", "WITHDRAWN", "ARCHIVED"]);
    });

    it("rejects invalid transitions and says which ones are allowed", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await expect(changeStatus("user-1", app.id, { status: "OFFER" })).rejects.toThrow(
        "Cannot change status from PLANNED to OFFER. Allowed: DRAFT, APPLIED, WITHDRAWN, ARCHIVED"
      );
    });

    it("rejects a no-op change", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await expect(changeStatus("user-1", app.id, { status: "PLANNED" })).rejects.toThrow("Application is already PLANNED");
    });

    it("stamps the submission date when moving to APPLIED, preferring the one the user gives", async () => {
      const a = await create("user-1", { companyName: "A" });
      expect((await changeStatus("user-1", a.id, { status: "APPLIED" })).appliedAt).toBe(NOW.toISOString());

      const b = await create("user-1", { companyName: "B" });
      expect((await changeStatus("user-1", b.id, { status: "APPLIED", appliedAt: "2026-06-10" })).appliedAt).toBe(
        "2026-06-10T00:00:00.000Z"
      );
    });

    it("only accepts appliedAt when moving to APPLIED", async () => {
      const app = await create("user-1", { companyName: "A", status: "APPLIED" });
      await expect(changeStatus("user-1", app.id, { status: "SCREENING", appliedAt: "2026-06-10" })).rejects.toThrow(
        "appliedAt can only be given when moving to APPLIED"
      );
    });

    it("archives and restores only to the prior status", async () => {
      const app = await create("user-1", { companyName: "A", status: "APPLIED" });
      await changeStatus("user-1", app.id, { status: "REJECTED" });
      const archived = await changeStatus("user-1", app.id, { status: "ARCHIVED" });
      expect(archived.archivedFromStatus).toBe("REJECTED");

      await expect(changeStatus("user-1", app.id, { status: "INTERVIEWING" })).rejects.toThrow(ValidationError);
      const restored = await changeStatus("user-1", app.id, { status: "REJECTED" });
      expect(restored).toMatchObject({ status: "REJECTED", archivedFromStatus: null });
    });

    it("refuses a stale version", async () => {
      const app = await create("user-1", { companyName: "A" });
      await changeStatus("user-1", app.id, { status: "DRAFT", version: 1 });
      await expect(changeStatus("user-1", app.id, { status: "APPLIED", version: 1 })).rejects.toThrow(ConflictError);
    });
  });

  describe("DeleteApplicationUseCase", () => {
    it("removes the application from every read path", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await new DeleteApplicationUseCase(deps).execute("user-1", app.id);

      await expect(new GetApplicationUseCase(deps).execute("user-1", app.id)).rejects.toThrow(NotFoundError);
      expect((await new ListApplicationsUseCase(deps).execute("user-1", {})).total).toBe(0);
      expect((await new GetApplicationAnalyticsUseCase(deps).execute("user-1")).total).toBe(0);
      await expect(new DeleteApplicationUseCase(deps).execute("user-1", app.id)).rejects.toThrow(NotFoundError);
    });

    it("frees the slot for a new application to the same role", async () => {
      const app = await create("user-1", { companyName: "Acme", jobTitle: "Engineer" });
      await new DeleteApplicationUseCase(deps).execute("user-1", app.id);
      await expect(create("user-1", { companyName: "Acme", jobTitle: "Engineer" })).resolves.toBeDefined();
    });

    it("cannot delete another user's application", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await expect(new DeleteApplicationUseCase(deps).execute("user-2", app.id)).rejects.toThrow(NotFoundError);
      await expect(new GetApplicationUseCase(deps).execute("user-1", app.id)).resolves.toBeDefined();
    });
  });

  describe("activities", () => {
    it("records the user's date separately from the recording time", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      const activity = await new AddApplicationActivityUseCase(deps).execute("user-1", app.id, {
        type: "PHONE_SCREEN",
        occurredAt: "2026-06-01",
      });
      expect(activity.occurredAt).toBe("2026-06-01T00:00:00.000Z");
      expect(activity.createdAt).toBe(NOW.toISOString());
    });

    it("never changes the application status on its own", async () => {
      const app = await create("user-1", { companyName: "Acme", status: "APPLIED" });
      await new AddApplicationActivityUseCase(deps).execute("user-1", app.id, { type: "OFFER_RECEIVED" });
      expect((await new GetApplicationUseCase(deps).execute("user-1", app.id)).application.status).toBe("APPLIED");
    });

    it("cannot be added to another user's application", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      await expect(
        new AddApplicationActivityUseCase(deps).execute("user-2", app.id, { type: "OTHER" })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("deadlines and follow-ups", () => {
    it("reports deadline state from the clock without touching application status", async () => {
      const app = await create("user-1", { companyName: "Acme", status: "APPLIED" });
      const add = new AddApplicationDeadlineUseCase(deps);
      const past = await add.execute("user-1", app.id, { type: "ASSESSMENT", dueAt: "2026-06-14T00:00:00Z" });
      const future = await add.execute("user-1", app.id, { type: "OFFER_RESPONSE", dueAt: "2026-06-20T00:00:00Z" });
      expect(past.deadline.state).toBe("OVERDUE");
      expect(future.deadline.state).toBe("UPCOMING");
      expect((await new GetApplicationUseCase(deps).execute("user-1", app.id)).application.status).toBe("APPLIED");
    });

    it("returns the existing deadline instead of creating a duplicate follow-up", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      const add = new AddApplicationDeadlineUseCase(deps);
      const first = await add.execute("user-1", app.id, { type: "FOLLOW_UP", dueAt: "2026-06-20T09:00:00Z" });
      const second = await add.execute("user-1", app.id, { type: "FOLLOW_UP", dueAt: "2026-06-20T09:00:00.000Z" });
      expect(first.created).toBe(true);
      expect(second.created).toBe(false);
      expect(second.deadline.id).toBe(first.deadline.id);
    });

    it("completing a follow-up records a FOLLOW_UP_SENT activity; reopening keeps that history", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      const { deadline } = await new AddApplicationDeadlineUseCase(deps).execute("user-1", app.id, {
        type: "FOLLOW_UP",
        dueAt: "2026-06-20T09:00:00Z",
        contactName: "Sam",
      });
      const update = new UpdateApplicationDeadlineUseCase(deps);

      const completed = await update.execute("user-1", app.id, deadline.id, { completed: true });
      expect(completed).toMatchObject({ state: "COMPLETED", completedAt: NOW.toISOString() });

      // Completing again is idempotent: no second activity.
      await update.execute("user-1", app.id, deadline.id, { completed: true });
      let detail = await new GetApplicationUseCase(deps).execute("user-1", app.id);
      expect(detail.activities.map((a) => [a.type, a.contactName])).toEqual([["FOLLOW_UP_SENT", "Sam"]]);

      const reopened = await update.execute("user-1", app.id, deadline.id, { completed: false });
      expect(reopened.state).toBe("UPCOMING");
      detail = await new GetApplicationUseCase(deps).execute("user-1", app.id);
      expect(detail.activities).toHaveLength(1);
    });

    it("completing a non-follow-up deadline does not add an activity", async () => {
      const app = await create("user-1", { companyName: "Acme" });
      const { deadline } = await new AddApplicationDeadlineUseCase(deps).execute("user-1", app.id, {
        type: "SUBMISSION",
        dueAt: "2026-06-20T09:00:00Z",
      });
      await new UpdateApplicationDeadlineUseCase(deps).execute("user-1", app.id, deadline.id, { completed: true });
      expect((await new GetApplicationUseCase(deps).execute("user-1", app.id)).activities).toEqual([]);
    });

    it("rejects a deadline id that belongs to a different application", async () => {
      const a = await create("user-1", { companyName: "A" });
      const b = await create("user-1", { companyName: "B" });
      const { deadline } = await new AddApplicationDeadlineUseCase(deps).execute("user-1", a.id, {
        type: "SUBMISSION",
        dueAt: "2026-06-20T09:00:00Z",
      });
      await expect(
        new UpdateApplicationDeadlineUseCase(deps).execute("user-1", b.id, deadline.id, { completed: true })
      ).rejects.toThrow("Deadline not found");
    });
  });

  describe("listing", () => {
    it("rejects unknown filters instead of ignoring them", () => {
      expect(() => parseApplicationListQuery({ colour: "blue" })).toThrow("Unknown query parameter: colour");
    });

    it("rejects repeated parameters and oversized pages", () => {
      expect(() => parseApplicationListQuery({ status: ["APPLIED", "OFFER"] })).toThrow(/single value/);
      expect(() => parseApplicationListQuery({ pageSize: "500" })).toThrow("pageSize must be at most 100");
      expect(() => parseApplicationListQuery({ page: "0" })).toThrow("page must be a positive integer");
    });

    it("picks a sensible default order per sort field", () => {
      expect(parseApplicationListQuery({}).order).toBe("desc");
      expect(parseApplicationListQuery({ sort: "company" }).order).toBe("asc");
      expect(parseApplicationListQuery({ sort: "nextDeadline" }).order).toBe("asc");
    });

    it("treats a bare appliedTo date as inclusive of that whole day", () => {
      expect(parseApplicationListQuery({ appliedTo: "2026-03-31" }).appliedTo).toBe("2026-03-31T23:59:59.999Z");
    });

    it("accepts comma-separated statuses", async () => {
      await create("user-1", { companyName: "A", status: "APPLIED" });
      await create("user-1", { companyName: "B", status: "OFFER" });
      await create("user-1", { companyName: "C", status: "PLANNED" });
      const page = await new ListApplicationsUseCase(deps).execute("user-1", { status: "APPLIED,OFFER", sort: "company" });
      expect(page.items.map((a) => a.companyName)).toEqual(["A", "B"]);
    });
  });
});
