import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "../../../src/repositories/sqlite/db";
import { SqliteJobApplicationRepository } from "../../../src/repositories/sqlite/jobApplicationRepository";
import { ApplicationListQuery } from "../../../src/repositories/applications/types";
import { JobApplication } from "../../../src/domain/applications/types";
import { makeActivity, makeApplication, makeDeadline, makeStatusChange } from "./fixtures";

function query(overrides: Partial<ApplicationListQuery> = {}): ApplicationListQuery {
  return { sort: "createdAt", order: "desc", page: 1, pageSize: 20, ...overrides };
}

describe("SqliteJobApplicationRepository", () => {
  let db: Database.Database;
  let repo: SqliteJobApplicationRepository;

  beforeEach(() => {
    db = createDatabase(":memory:");
    repo = new SqliteJobApplicationRepository(db);
  });

  afterEach(() => db.close());

  async function seed(overrides: Partial<JobApplication> = {}): Promise<JobApplication> {
    const app = makeApplication(overrides);
    await repo.create(app, makeStatusChange({ id: `h-${app.id}`, applicationId: app.id, userId: app.userId, toStatus: app.status }));
    return app;
  }

  it("round-trips every field, including nested JSON", async () => {
    const app = await seed({
      salary: { min: 100, max: 200, currency: "USD" },
      tags: ["Backend", "Remote"],
      contacts: [{ name: "Sam", role: "Recruiter", organization: null, email: "sam@acme.io", phone: null, profileUrl: null, notes: null }],
      documents: [{ type: "RESUME", referenceId: "r1", versionId: "v2", url: null, label: null }],
      workArrangement: "REMOTE",
      employmentType: "FULL_TIME",
    });
    expect(await repo.findById(app.id)).toEqual(app);
  });

  it("records the initial status in history together with the application", async () => {
    const app = await seed({ status: "APPLIED" });
    const history = await repo.listStatusHistory(app.id);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ fromStatus: null, toStatus: "APPLIED" });
  });

  it("rolls back the application insert if the history insert fails (atomic create)", async () => {
    const app = makeApplication({ id: "atomic" });
    // Duplicate history id with a pre-existing row forces the second insert to fail.
    await seed({ id: "other" });
    await expect(repo.create(app, makeStatusChange({ id: "h-other", applicationId: "atomic" }))).rejects.toThrow();
    expect(await repo.findById("atomic")).toBeNull();
  });

  describe("version-guarded writes", () => {
    it("updates when the expected version matches", async () => {
      const app = await seed();
      expect(await repo.update({ ...app, notes: "hi", version: 2 }, 1)).toBe(true);
      expect((await repo.findById(app.id))!.notes).toBe("hi");
    });

    it("refuses to write when another update got there first", async () => {
      const app = await seed();
      await repo.update({ ...app, notes: "first", version: 2 }, 1);
      expect(await repo.update({ ...app, notes: "second", version: 2 }, 1)).toBe(false);
      expect((await repo.findById(app.id))!.notes).toBe("first");
    });

    it("does not record a status change when the version check fails", async () => {
      const app = await seed();
      await repo.update({ ...app, version: 2 }, 1);
      const written = await repo.changeStatus(
        { ...app, status: "APPLIED", version: 2 },
        1,
        makeStatusChange({ id: "late", applicationId: app.id, fromStatus: "PLANNED", toStatus: "APPLIED" })
      );
      expect(written).toBe(false);
      expect(await repo.listStatusHistory(app.id)).toHaveLength(1);
    });
  });

  describe("list", () => {
    it("only ever returns the requesting user's live applications", async () => {
      await seed({ id: "mine" });
      await seed({ id: "theirs", userId: "user-2" });
      await seed({ id: "deleted", deletedAt: "2026-01-02T00:00:00.000Z" });
      const result = await repo.list("user-1", query());
      expect(result.items.map((a) => a.id)).toEqual(["mine"]);
      expect(result.total).toBe(1);
    });

    it("hides archived applications unless asked for", async () => {
      await seed({ id: "live" });
      await seed({ id: "archived", status: "ARCHIVED", archivedFromStatus: "REJECTED" });
      expect((await repo.list("user-1", query())).items.map((a) => a.id)).toEqual(["live"]);
      expect((await repo.list("user-1", query({ includeArchived: true }))).total).toBe(2);
      expect((await repo.list("user-1", query({ statuses: ["ARCHIVED"] }))).items.map((a) => a.id)).toEqual(["archived"]);
    });

    it("combines filters with AND semantics", async () => {
      await seed({ id: "a", status: "APPLIED", priority: "HIGH", tags: ["Remote"], workArrangement: "REMOTE" });
      await seed({ id: "b", status: "APPLIED", priority: "LOW", tags: ["Remote"], workArrangement: "REMOTE" });
      await seed({ id: "c", status: "PLANNED", priority: "HIGH", tags: ["Remote"], workArrangement: "REMOTE" });
      await seed({ id: "d", status: "APPLIED", priority: "HIGH", tags: ["Onsite"], workArrangement: "ONSITE" });

      const result = await repo.list(
        "user-1",
        query({ statuses: ["APPLIED"], priorities: ["HIGH"], tag: "remote", workArrangement: "REMOTE" })
      );
      expect(result.items.map((a) => a.id)).toEqual(["a"]);
    });

    it("filters by company case-insensitively and by applied date range", async () => {
      await seed({ id: "a", companyName: "Acme", appliedAt: "2026-03-10T00:00:00.000Z", status: "APPLIED" });
      await seed({ id: "b", companyName: "ACME", appliedAt: "2026-05-10T00:00:00.000Z", status: "APPLIED" });
      await seed({ id: "c", companyName: "Globex", appliedAt: "2026-03-15T00:00:00.000Z", status: "APPLIED" });

      expect((await repo.list("user-1", query({ company: "acme" }))).total).toBe(2);
      const inMarch = await repo.list(
        "user-1",
        query({ appliedFrom: "2026-03-01T00:00:00.000Z", appliedTo: "2026-03-31T23:59:59.999Z" })
      );
      expect(inMarch.items.map((a) => a.id).sort()).toEqual(["a", "c"]);
    });

    it("searches company, title, notes and recruiter contacts", async () => {
      await seed({ id: "by-company", companyName: "Initech" });
      await seed({ id: "by-title", jobTitle: "Staff Platform Engineer" });
      await seed({ id: "by-notes", notes: "Referred by Priya" });
      await seed({
        id: "by-contact",
        contacts: [{ name: "Jordan Recruiter", role: null, organization: null, email: null, phone: null, profileUrl: null, notes: null }],
      });

      const ids = async (search: string) => (await repo.list("user-1", query({ search }))).items.map((a) => a.id);
      expect(await ids("initech")).toEqual(["by-company"]);
      expect(await ids("platform")).toEqual(["by-title"]);
      expect(await ids("priya")).toEqual(["by-notes"]);
      expect(await ids("jordan")).toEqual(["by-contact"]);
      expect(await ids("nothing-matches")).toEqual([]);
    });

    it("treats LIKE wildcards in the search term literally", async () => {
      await seed({ id: "percent", notes: "100% remote" });
      await seed({ id: "plain", notes: "1000 remote" });
      expect((await repo.list("user-1", query({ search: "100%" }))).items.map((a) => a.id)).toEqual(["percent"]);
      expect((await repo.list("user-1", query({ search: "_" }))).items).toEqual([]);
    });

    it("sorts deterministically, breaking ties by id", async () => {
      for (const id of ["c", "a", "b"]) await seed({ id });
      const result = await repo.list("user-1", query({ sort: "createdAt", order: "desc" }));
      expect(result.items.map((a) => a.id)).toEqual(["a", "b", "c"]);
    });

    it("sorts status in lifecycle order and priority by urgency", async () => {
      await seed({ id: "offer", status: "OFFER", priority: "LOW" });
      await seed({ id: "planned", status: "PLANNED", priority: "URGENT" });
      await seed({ id: "applied", status: "APPLIED", priority: "HIGH" });

      const byStatus = await repo.list("user-1", query({ sort: "status", order: "asc" }));
      expect(byStatus.items.map((a) => a.id)).toEqual(["planned", "applied", "offer"]);
      const byPriority = await repo.list("user-1", query({ sort: "priority", order: "desc" }));
      expect(byPriority.items.map((a) => a.id)).toEqual(["planned", "applied", "offer"]);
    });

    it("sorts by next open deadline with applications without deadlines last", async () => {
      await seed({ id: "none" });
      await seed({ id: "later" });
      await seed({ id: "sooner" });
      await repo.addDeadline(makeDeadline({ id: "d1", applicationId: "later", dueAt: "2026-03-01T00:00:00.000Z" }));
      await repo.addDeadline(makeDeadline({ id: "d2", applicationId: "sooner", dueAt: "2026-02-01T00:00:00.000Z" }));
      // A completed earlier deadline must not count as "next".
      await repo.addDeadline(
        makeDeadline({ id: "d3", applicationId: "later", dueAt: "2026-01-15T00:00:00.000Z", completedAt: "2026-01-14T00:00:00.000Z" })
      );

      const result = await repo.list("user-1", query({ sort: "nextDeadline", order: "asc" }));
      expect(result.items.map((a) => a.id)).toEqual(["sooner", "later", "none"]);
    });

    it("paginates and reports the total across all pages", async () => {
      for (let i = 0; i < 5; i++) await seed({ id: `app-${i}`, createdAt: `2026-01-0${i + 1}T00:00:00.000Z` });
      const page2 = await repo.list("user-1", query({ page: 2, pageSize: 2 }));
      expect(page2.total).toBe(5);
      expect(page2.items.map((a) => a.id)).toEqual(["app-2", "app-1"]);
    });
  });

  describe("duplicates", () => {
    it("matches on job posting id first, then on company + title", async () => {
      await seed({ id: "posting", jobPostingId: "job-1", companyName: "X", jobTitle: "Y" });
      await seed({ id: "named", companyName: "Acme", jobTitle: "Backend Engineer" });

      expect((await repo.findActiveDuplicate("user-1", { jobPostingId: "job-1", normalizedCompany: null, normalizedTitle: null }))?.id).toBe(
        "posting"
      );
      expect(
        (await repo.findActiveDuplicate("user-1", { jobPostingId: null, normalizedCompany: "acme", normalizedTitle: "backend engineer" }))?.id
      ).toBe("named");
    });

    it("ignores archived, deleted, and other users' applications", async () => {
      await seed({ id: "archived", status: "ARCHIVED", archivedFromStatus: "REJECTED" });
      await seed({ id: "deleted", deletedAt: "2026-01-02T00:00:00.000Z" });
      await seed({ id: "theirs", userId: "user-2" });
      expect(
        await repo.findActiveDuplicate("user-1", { jobPostingId: null, normalizedCompany: "acme", normalizedTitle: "backend engineer" })
      ).toBeNull();
    });
  });

  describe("activities and deadlines", () => {
    it("orders activities by when they happened, not when they were recorded", async () => {
      await seed();
      await repo.addActivity(makeActivity({ id: "late", occurredAt: "2026-01-05T00:00:00.000Z", createdAt: "2026-01-06T00:00:00.000Z" }));
      await repo.addActivity(makeActivity({ id: "early", occurredAt: "2026-01-02T00:00:00.000Z", createdAt: "2026-01-07T00:00:00.000Z" }));
      expect((await repo.listActivities("app-1")).map((a) => a.id)).toEqual(["early", "late"]);
    });

    it("bumps lastActivityAt when an activity is recorded, but never moves it backwards", async () => {
      await seed({ lastActivityAt: "2026-01-10T00:00:00.000Z" });
      await repo.addActivity(makeActivity({ id: "old", createdAt: "2026-01-05T00:00:00.000Z" }));
      expect((await repo.findById("app-1"))!.lastActivityAt).toBe("2026-01-10T00:00:00.000Z");
      await repo.addActivity(makeActivity({ id: "new", createdAt: "2026-01-20T00:00:00.000Z" }));
      expect((await repo.findById("app-1"))!.lastActivityAt).toBe("2026-01-20T00:00:00.000Z");
    });

    it("writes a completed deadline and its completion activity together", async () => {
      await seed();
      const deadline = makeDeadline({ type: "FOLLOW_UP" });
      await repo.addDeadline(deadline);
      await repo.updateDeadline(
        { ...deadline, completedAt: "2026-01-03T00:00:00.000Z" },
        makeActivity({ id: "followed-up", type: "FOLLOW_UP_SENT" })
      );
      expect((await repo.findDeadline(deadline.id))!.completedAt).toBe("2026-01-03T00:00:00.000Z");
      expect((await repo.listActivities("app-1")).map((a) => a.type)).toEqual(["FOLLOW_UP_SENT"]);
    });

    it("rolls back the deadline completion if the activity insert fails", async () => {
      await seed();
      const deadline = makeDeadline({ type: "FOLLOW_UP" });
      await repo.addDeadline(deadline);
      await repo.addActivity(makeActivity({ id: "taken" }));
      await expect(
        repo.updateDeadline({ ...deadline, completedAt: "2026-01-03T00:00:00.000Z" }, makeActivity({ id: "taken" }))
      ).rejects.toThrow();
      expect((await repo.findDeadline(deadline.id))!.completedAt).toBeNull();
    });

    it("finds an open deadline with the same type and due time (duplicate follow-up detection)", async () => {
      await seed();
      await repo.addDeadline(makeDeadline({ id: "open", type: "FOLLOW_UP" }));
      expect((await repo.findOpenDeadline("app-1", "FOLLOW_UP", "2026-02-01T00:00:00.000Z"))?.id).toBe("open");
      expect(await repo.findOpenDeadline("app-1", "SUBMISSION", "2026-02-01T00:00:00.000Z")).toBeNull();
    });
  });
});
