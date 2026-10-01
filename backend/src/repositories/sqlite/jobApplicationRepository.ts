import { ApplicationSubmission } from "../../domain/apply/types";
import Database from "better-sqlite3";
import {
  ApplicationActivity,
  ApplicationDeadline,
  JobApplication,
  StatusChange,
} from "../../domain/applications/types";
import {
  ApplicationListQuery,
  ApplicationListResult,
  ApplicationSortField,
  DuplicateCriteria,
  JobApplicationRepository,
  UpcomingDeadline,
} from "../applications/types";

interface ApplicationRow {
  id: string;
  user_id: string;
  company_name: string | null;
  company_website: string | null;
  industry: string | null;
  job_title: string | null;
  job_description: string | null;
  job_location: string | null;
  employment_type: string | null;
  work_arrangement: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  job_url: string | null;
  job_posting_id: string | null;
  source_match_id: string | null;
  origin: string;
  source: string | null;
  status: string;
  archived_from_status: string | null;
  priority: string;
  tags: string;
  notes: string | null;
  contacts: string;
  documents: string;
  applied_at: string | null;
  last_activity_at: string;
  version: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface StatusRow {
  id: string;
  application_id: string;
  user_id: string;
  from_status: string | null;
  to_status: string;
  source: string;
  actor_user_id: string | null;
  note: string | null;
  changed_at: string;
}

interface ActivityRow {
  id: string;
  application_id: string;
  user_id: string;
  type: string;
  occurred_at: string;
  notes: string | null;
  contact_name: string | null;
  created_at: string;
}

interface DeadlineRow {
  id: string;
  application_id: string;
  user_id: string;
  type: string;
  due_at: string;
  notes: string | null;
  contact_name: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

function toApplication(row: ApplicationRow): JobApplication {
  return {
    id: row.id,
    userId: row.user_id,
    companyName: row.company_name,
    companyWebsite: row.company_website,
    industry: row.industry,
    jobTitle: row.job_title,
    jobDescription: row.job_description,
    jobLocation: row.job_location,
    employmentType: row.employment_type as JobApplication["employmentType"],
    workArrangement: row.work_arrangement as JobApplication["workArrangement"],
    salary: { min: row.salary_min, max: row.salary_max, currency: row.salary_currency },
    jobUrl: row.job_url,
    jobPostingId: row.job_posting_id,
    sourceMatchId: row.source_match_id,
    origin: row.origin as JobApplication["origin"],
    source: row.source,
    status: row.status as JobApplication["status"],
    archivedFromStatus: row.archived_from_status as JobApplication["archivedFromStatus"],
    priority: row.priority as JobApplication["priority"],
    tags: JSON.parse(row.tags),
    notes: row.notes,
    contacts: JSON.parse(row.contacts),
    documents: JSON.parse(row.documents),
    appliedAt: row.applied_at,
    lastActivityAt: row.last_activity_at,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function applicationParams(app: JobApplication) {
  return {
    id: app.id,
    userId: app.userId,
    companyName: app.companyName,
    companyWebsite: app.companyWebsite,
    industry: app.industry,
    jobTitle: app.jobTitle,
    jobDescription: app.jobDescription,
    jobLocation: app.jobLocation,
    employmentType: app.employmentType,
    workArrangement: app.workArrangement,
    salaryMin: app.salary.min,
    salaryMax: app.salary.max,
    salaryCurrency: app.salary.currency,
    jobUrl: app.jobUrl,
    jobPostingId: app.jobPostingId,
    sourceMatchId: app.sourceMatchId,
    origin: app.origin,
    source: app.source,
    status: app.status,
    archivedFromStatus: app.archivedFromStatus,
    priority: app.priority,
    tags: JSON.stringify(app.tags),
    notes: app.notes,
    contacts: JSON.stringify(app.contacts),
    documents: JSON.stringify(app.documents),
    appliedAt: app.appliedAt,
    lastActivityAt: app.lastActivityAt,
    version: app.version,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
    deletedAt: app.deletedAt,
  };
}

function toStatusChange(row: StatusRow): StatusChange {
  return {
    id: row.id,
    applicationId: row.application_id,
    userId: row.user_id,
    fromStatus: row.from_status as StatusChange["fromStatus"],
    toStatus: row.to_status as StatusChange["toStatus"],
    source: row.source as StatusChange["source"],
    actorUserId: row.actor_user_id,
    note: row.note,
    changedAt: row.changed_at,
  };
}

function toActivity(row: ActivityRow): ApplicationActivity {
  return {
    id: row.id,
    applicationId: row.application_id,
    userId: row.user_id,
    type: row.type as ApplicationActivity["type"],
    occurredAt: row.occurred_at,
    notes: row.notes,
    contactName: row.contact_name,
    createdAt: row.created_at,
  };
}

function toDeadline(row: DeadlineRow): ApplicationDeadline {
  return {
    id: row.id,
    applicationId: row.application_id,
    userId: row.user_id,
    type: row.type as ApplicationDeadline["type"],
    dueAt: row.due_at,
    notes: row.notes,
    contactName: row.contact_name,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const NEXT_DEADLINE_EXPR =
  "(SELECT MIN(d.due_at) FROM application_deadlines d WHERE d.application_id = a.id AND d.completed_at IS NULL)";

/**
 * Whitelisted sort expressions (ARCH-006 §37): clients pick a field
 * name, never a SQL fragment. Status sorts in lifecycle order and
 * priority by urgency rather than alphabetically.
 */
const SORT_EXPRESSIONS: Record<ApplicationSortField, string> = {
  createdAt: "a.created_at",
  updatedAt: "a.updated_at",
  lastActivityAt: "a.last_activity_at",
  appliedAt: "a.applied_at",
  company: "LOWER(a.company_name)",
  status: `CASE a.status
    WHEN 'PLANNED' THEN 1 WHEN 'DRAFT' THEN 2 WHEN 'APPLIED' THEN 3 WHEN 'SCREENING' THEN 4
    WHEN 'INTERVIEWING' THEN 5 WHEN 'OFFER' THEN 6 WHEN 'ACCEPTED' THEN 7 WHEN 'REJECTED' THEN 8
    WHEN 'WITHDRAWN' THEN 9 ELSE 10 END`,
  priority: "CASE a.priority WHEN 'LOW' THEN 1 WHEN 'MEDIUM' THEN 2 WHEN 'HIGH' THEN 3 ELSE 4 END",
  nextDeadline: NEXT_DEADLINE_EXPR,
};

interface SubmissionRow {
  id: string;
  user_id: string;
  application_id: string;
  job_posting_id: string;
  resume_id: string;
  channel: string;
  snapshot: string;
  idempotency_key: string;
  created_at: string;
}

function toSubmission(row: SubmissionRow): ApplicationSubmission {
  return {
    id: row.id,
    userId: row.user_id,
    applicationId: row.application_id,
    jobPostingId: row.job_posting_id,
    resumeId: row.resume_id,
    channel: row.channel as ApplicationSubmission["channel"],
    snapshot: JSON.parse(row.snapshot),
    idempotencyKey: row.idempotency_key,
    createdAt: row.created_at,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export class SqliteJobApplicationRepository implements JobApplicationRepository {
  constructor(private readonly db: Database.Database) {}

  async create(application: JobApplication, initialStatus: StatusChange): Promise<void> {
    this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO job_applications (id, user_id, company_name, company_website, industry, job_title, job_description, job_location, employment_type, work_arrangement, salary_min, salary_max, salary_currency, job_url, job_posting_id, source_match_id, origin, source, status, archived_from_status, priority, tags, notes, contacts, documents, applied_at, last_activity_at, version, created_at, updated_at, deleted_at)
           VALUES (@id, @userId, @companyName, @companyWebsite, @industry, @jobTitle, @jobDescription, @jobLocation, @employmentType, @workArrangement, @salaryMin, @salaryMax, @salaryCurrency, @jobUrl, @jobPostingId, @sourceMatchId, @origin, @source, @status, @archivedFromStatus, @priority, @tags, @notes, @contacts, @documents, @appliedAt, @lastActivityAt, @version, @createdAt, @updatedAt, @deletedAt)`
        )
        .run(applicationParams(application));
      this.insertStatusChange(initialStatus);
    })();
  }

  async submit(params: { application: JobApplication; expectedVersion: number | null; statusChange: StatusChange; submission: ApplicationSubmission }): Promise<boolean> {
    const { application, expectedVersion, statusChange, submission } = params;
    return this.db.transaction(() => {
      if (expectedVersion === null) {
        // Another request may have created an application for this posting since the caller checked.
        const taken = this.db
          .prepare("SELECT 1 FROM job_applications WHERE user_id = ? AND job_posting_id = ? AND deleted_at IS NULL AND status <> 'ARCHIVED'")
          .get(application.userId, application.jobPostingId);
        if (taken) return false;
        this.db
          .prepare(
            `INSERT INTO job_applications (id, user_id, company_name, company_website, industry, job_title, job_description, job_location, employment_type, work_arrangement, salary_min, salary_max, salary_currency, job_url, job_posting_id, source_match_id, origin, source, status, archived_from_status, priority, tags, notes, contacts, documents, applied_at, last_activity_at, version, created_at, updated_at, deleted_at)
             VALUES (@id, @userId, @companyName, @companyWebsite, @industry, @jobTitle, @jobDescription, @jobLocation, @employmentType, @workArrangement, @salaryMin, @salaryMax, @salaryCurrency, @jobUrl, @jobPostingId, @sourceMatchId, @origin, @source, @status, @archivedFromStatus, @priority, @tags, @notes, @contacts, @documents, @appliedAt, @lastActivityAt, @version, @createdAt, @updatedAt, @deletedAt)`
          )
          .run(applicationParams(application));
      } else if (!this.updateGuarded(application, expectedVersion)) {
        return false;
      }
      this.insertStatusChange(statusChange);
      this.db
        .prepare(
          `INSERT INTO application_submissions (id, user_id, application_id, job_posting_id, resume_id, channel, snapshot, idempotency_key, created_at)
           VALUES (@id, @userId, @applicationId, @jobPostingId, @resumeId, @channel, @snapshot, @idempotencyKey, @createdAt)`
        )
        .run({ ...submission, snapshot: JSON.stringify(submission.snapshot) });
      return true;
    })();
  }

  async findSubmissionByIdempotencyKey(userId: string, idempotencyKey: string): Promise<ApplicationSubmission | null> {
    const row = this.db.prepare("SELECT * FROM application_submissions WHERE user_id = ? AND idempotency_key = ?").get(userId, idempotencyKey) as SubmissionRow | undefined;
    return row ? toSubmission(row) : null;
  }

  async listSubmissions(applicationId: string): Promise<ApplicationSubmission[]> {
    const rows = this.db.prepare("SELECT * FROM application_submissions WHERE application_id = ? ORDER BY created_at ASC").all(applicationId) as SubmissionRow[];
    return rows.map(toSubmission);
  }

  async findById(applicationId: string): Promise<JobApplication | null> {
    const row = this.db.prepare("SELECT * FROM job_applications WHERE id = ?").get(applicationId) as ApplicationRow | undefined;
    return row ? toApplication(row) : null;
  }

  async update(application: JobApplication, expectedVersion: number): Promise<boolean> {
    return this.updateGuarded(application, expectedVersion);
  }

  async changeStatus(application: JobApplication, expectedVersion: number, change: StatusChange): Promise<boolean> {
    return this.db.transaction(() => {
      if (!this.updateGuarded(application, expectedVersion)) {
        return false;
      }
      this.insertStatusChange(change);
      return true;
    })();
  }

  async list(userId: string, query: ApplicationListQuery): Promise<ApplicationListResult> {
    const clauses = ["a.user_id = ?", "a.deleted_at IS NULL"];
    const params: unknown[] = [userId];

    const explicitlyWantsArchived = query.statuses?.includes("ARCHIVED") ?? false;
    if (!query.includeArchived && !explicitlyWantsArchived) {
      clauses.push("a.status != 'ARCHIVED'");
    }
    if (query.statuses && query.statuses.length > 0) {
      clauses.push(`a.status IN (${query.statuses.map(() => "?").join(",")})`);
      params.push(...query.statuses);
    }
    if (query.priorities && query.priorities.length > 0) {
      clauses.push(`a.priority IN (${query.priorities.map(() => "?").join(",")})`);
      params.push(...query.priorities);
    }
    if (query.company) {
      clauses.push("LOWER(a.company_name) = ?");
      params.push(query.company.trim().toLowerCase());
    }
    if (query.tag) {
      clauses.push("EXISTS (SELECT 1 FROM json_each(a.tags) t WHERE LOWER(t.value) = ?)");
      params.push(query.tag.trim().toLowerCase());
    }
    if (query.employmentType) {
      clauses.push("a.employment_type = ?");
      params.push(query.employmentType);
    }
    if (query.workArrangement) {
      clauses.push("a.work_arrangement = ?");
      params.push(query.workArrangement);
    }
    if (query.appliedFrom) {
      clauses.push("a.applied_at >= ?");
      params.push(query.appliedFrom);
    }
    if (query.appliedTo) {
      clauses.push("a.applied_at <= ?");
      params.push(query.appliedTo);
    }
    if (query.search) {
      // SRS-005 §17.1 search fields. Contacts are searched as their
      // stored JSON so recruiter names/emails match without a join.
      clauses.push(
        `LOWER(COALESCE(a.company_name, '') || ' ' || COALESCE(a.job_title, '') || ' ' || COALESCE(a.job_location, '') || ' ' ||
               COALESCE(a.notes, '') || ' ' || a.contacts || ' ' || COALESCE(a.job_posting_id, '') || ' ' ||
               COALESCE(a.job_url, '') || ' ' || COALESCE(a.source, '') || ' ' || a.status || ' ' || a.tags) LIKE ? ESCAPE '\\'`
      );
      params.push(`%${escapeLike(query.search.trim().toLowerCase())}%`);
    }

    const where = clauses.join(" AND ");
    const total = (this.db.prepare(`SELECT COUNT(*) AS total FROM job_applications a WHERE ${where}`).get(...params) as { total: number })
      .total;

    // Deterministic ordering for equal sort keys (SRS-005 §19.2): nulls
    // last regardless of direction, then id as the final tie-breaker.
    const direction = query.order === "asc" ? "ASC" : "DESC";
    const sortExpr = SORT_EXPRESSIONS[query.sort];
    const rows = this.db
      .prepare(
        `SELECT a.* FROM job_applications a WHERE ${where}
         ORDER BY ${sortExpr} ${direction} NULLS LAST, a.id ASC
         LIMIT ? OFFSET ?`
      )
      .all(...params, query.pageSize, (query.page - 1) * query.pageSize) as ApplicationRow[];

    return { items: rows.map(toApplication), total };
  }

  async findActiveDuplicate(userId: string, criteria: DuplicateCriteria): Promise<JobApplication | null> {
    // "Active" means live and not archived: re-applying to a role you
    // archived a year ago is a legitimate new application.
    if (criteria.jobPostingId) {
      const row = this.db
        .prepare(
          `SELECT * FROM job_applications
           WHERE user_id = ? AND deleted_at IS NULL AND status != 'ARCHIVED' AND job_posting_id = ?
           ORDER BY created_at ASC LIMIT 1`
        )
        .get(userId, criteria.jobPostingId) as ApplicationRow | undefined;
      if (row) return toApplication(row);
    }
    if (criteria.normalizedCompany && criteria.normalizedTitle) {
      const row = this.db
        .prepare(
          `SELECT * FROM job_applications
           WHERE user_id = ? AND deleted_at IS NULL AND status != 'ARCHIVED'
             AND LOWER(TRIM(company_name)) = ? AND LOWER(TRIM(job_title)) = ?
           ORDER BY created_at ASC LIMIT 1`
        )
        .get(userId, criteria.normalizedCompany, criteria.normalizedTitle) as ApplicationRow | undefined;
      if (row) return toApplication(row);
    }
    return null;
  }

  async listStatusHistory(applicationId: string): Promise<StatusChange[]> {
    const rows = this.db
      .prepare("SELECT * FROM application_status_history WHERE application_id = ? ORDER BY changed_at ASC, rowid ASC")
      .all(applicationId) as StatusRow[];
    return rows.map(toStatusChange);
  }

  async listStatusHistoryForUser(userId: string): Promise<StatusChange[]> {
    const rows = this.db
      .prepare(
        `SELECT h.* FROM application_status_history h
         JOIN job_applications a ON a.id = h.application_id
         WHERE h.user_id = ? AND a.deleted_at IS NULL
         ORDER BY h.changed_at ASC, h.rowid ASC`
      )
      .all(userId) as StatusRow[];
    return rows.map(toStatusChange);
  }

  async listAllForUser(userId: string): Promise<JobApplication[]> {
    const rows = this.db
      .prepare("SELECT * FROM job_applications WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at ASC, id ASC")
      .all(userId) as ApplicationRow[];
    return rows.map(toApplication);
  }

  async addActivity(activity: ApplicationActivity): Promise<void> {
    this.db.transaction(() => {
      this.insertActivity(activity);
      this.touchLastActivity(activity.applicationId, activity.createdAt);
    })();
  }

  async listActivities(applicationId: string): Promise<ApplicationActivity[]> {
    const rows = this.db
      .prepare("SELECT * FROM application_activities WHERE application_id = ? ORDER BY occurred_at ASC, created_at ASC, rowid ASC")
      .all(applicationId) as ActivityRow[];
    return rows.map(toActivity);
  }

  async addDeadline(deadline: ApplicationDeadline): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO application_deadlines (id, application_id, user_id, type, due_at, notes, contact_name, completed_at, created_at, updated_at)
         VALUES (@id, @applicationId, @userId, @type, @dueAt, @notes, @contactName, @completedAt, @createdAt, @updatedAt)`
      )
      .run(deadline);
  }

  async findDeadline(deadlineId: string): Promise<ApplicationDeadline | null> {
    const row = this.db.prepare("SELECT * FROM application_deadlines WHERE id = ?").get(deadlineId) as DeadlineRow | undefined;
    return row ? toDeadline(row) : null;
  }

  async findOpenDeadline(
    applicationId: string,
    type: ApplicationDeadline["type"],
    dueAt: string
  ): Promise<ApplicationDeadline | null> {
    const row = this.db
      .prepare(
        "SELECT * FROM application_deadlines WHERE application_id = ? AND type = ? AND due_at = ? AND completed_at IS NULL LIMIT 1"
      )
      .get(applicationId, type, dueAt) as DeadlineRow | undefined;
    return row ? toDeadline(row) : null;
  }

  async updateDeadline(deadline: ApplicationDeadline, completionActivity: ApplicationActivity | null): Promise<void> {
    this.db.transaction(() => {
      this.db
        .prepare(
          `UPDATE application_deadlines SET
             type = @type, due_at = @dueAt, notes = @notes, contact_name = @contactName,
             completed_at = @completedAt, updated_at = @updatedAt
           WHERE id = @id`
        )
        .run(deadline);
      if (completionActivity) {
        this.insertActivity(completionActivity);
        this.touchLastActivity(completionActivity.applicationId, completionActivity.createdAt);
      }
    })();
  }

  async listDeadlines(applicationId: string): Promise<ApplicationDeadline[]> {
    const rows = this.db
      .prepare("SELECT * FROM application_deadlines WHERE application_id = ? ORDER BY due_at ASC, rowid ASC")
      .all(applicationId) as DeadlineRow[];
    return rows.map(toDeadline);
  }

  async listOpenDeadlinesForUser(userId: string, limit: number): Promise<UpcomingDeadline[]> {
    const rows = this.db
      .prepare(
        `SELECT d.*, a.company_name AS app_company_name, a.job_title AS app_job_title
         FROM application_deadlines d
         JOIN job_applications a ON a.id = d.application_id
         WHERE d.user_id = ? AND d.completed_at IS NULL AND a.deleted_at IS NULL AND a.status != 'ARCHIVED'
         ORDER BY d.due_at ASC, d.id ASC
         LIMIT ?`
      )
      .all(userId, limit) as Array<DeadlineRow & { app_company_name: string | null; app_job_title: string | null }>;
    return rows.map((row) => ({
      deadline: toDeadline(row),
      companyName: row.app_company_name,
      jobTitle: row.app_job_title,
    }));
  }

  async countOpenDeadlinesDueBefore(userId: string, before: string): Promise<number> {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM application_deadlines d
         JOIN job_applications a ON a.id = d.application_id
         WHERE d.user_id = ? AND d.completed_at IS NULL AND a.deleted_at IS NULL AND a.status != 'ARCHIVED'
           AND d.due_at < ?`
      )
      .get(userId, before) as { total: number };
    return row.total;
  }

  private updateGuarded(application: JobApplication, expectedVersion: number): boolean {
    const result = this.db
      .prepare(
        `UPDATE job_applications SET
           company_name = @companyName, company_website = @companyWebsite, industry = @industry,
           job_title = @jobTitle, job_description = @jobDescription, job_location = @jobLocation,
           employment_type = @employmentType, work_arrangement = @workArrangement,
           salary_min = @salaryMin, salary_max = @salaryMax, salary_currency = @salaryCurrency,
           job_url = @jobUrl, job_posting_id = @jobPostingId, source_match_id = @sourceMatchId,
           origin = @origin, source = @source, status = @status, archived_from_status = @archivedFromStatus,
           priority = @priority, tags = @tags, notes = @notes, contacts = @contacts, documents = @documents,
           applied_at = @appliedAt, last_activity_at = @lastActivityAt, version = @version,
           updated_at = @updatedAt, deleted_at = @deletedAt
         WHERE id = @id AND version = @expectedVersion`
      )
      .run({ ...applicationParams(application), expectedVersion });
    return result.changes === 1;
  }

  private insertStatusChange(change: StatusChange): void {
    this.db
      .prepare(
        `INSERT INTO application_status_history (id, application_id, user_id, from_status, to_status, source, actor_user_id, note, changed_at)
         VALUES (@id, @applicationId, @userId, @fromStatus, @toStatus, @source, @actorUserId, @note, @changedAt)`
      )
      .run(change);
  }

  private insertActivity(activity: ApplicationActivity): void {
    this.db
      .prepare(
        `INSERT INTO application_activities (id, application_id, user_id, type, occurred_at, notes, contact_name, created_at)
         VALUES (@id, @applicationId, @userId, @type, @occurredAt, @notes, @contactName, @createdAt)`
      )
      .run(activity);
  }

  private touchLastActivity(applicationId: string, at: string): void {
    this.db
      .prepare("UPDATE job_applications SET last_activity_at = ? WHERE id = ? AND last_activity_at < ?")
      .run(at, applicationId, at);
  }
}
