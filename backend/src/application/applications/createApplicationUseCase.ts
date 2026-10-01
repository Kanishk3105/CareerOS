import { ApplicationOrigin, JobApplication, StatusChange } from "../../domain/applications/types";
import { EmploymentType } from "../../domain/profile/types";
import { JobPosting } from "../../domain/matching/types";
import { ConflictError, NotFoundError, ValidationError } from "../../common/errors";
import { EditableApplicationFields, EMPLOYMENT_TYPES, validateCreateApplication } from "../../services/applications/validation";
import { auditApplicationEvent } from "./access";
import { ApplicationDeps } from "./deps";

const PRE_SUBMISSION_STATUSES = ["PLANNED", "DRAFT"];

/** Job postings carry free-form employment types ("full-time"); keep only ones that map cleanly. */
function normalizeEmploymentType(raw: string): EmploymentType | null {
  const candidate = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  return EMPLOYMENT_TYPES.includes(candidate as EmploymentType) ? (candidate as EmploymentType) : null;
}

/**
 * Copies what the posting says at creation time. It is a snapshot the
 * user can edit freely; the posting itself stays owned by Job
 * Recommendation and is referenced by id (SRS-005 §7.2, §7.4).
 */
function snapshotFromJob(job: JobPosting): Partial<EditableApplicationFields> {
  return {
    companyName: job.company,
    jobTitle: job.title,
    jobLocation: job.location,
    employmentType: normalizeEmploymentType(job.employmentType),
  };
}

/**
 * SRS-005-FR-001, §7.1–7.5. Always creates for the authenticated user
 * (never a client-supplied owner). Exact duplicates — same job posting,
 * or same company and title — among live applications are refused with
 * the existing id in `details` so the client can navigate to it; the
 * caller can pass `allowDuplicate: true` for a deliberate re-application
 * (§7.5 "SHALL avoid silently creating duplicate application records").
 */
export class CreateApplicationUseCase {
  constructor(private readonly deps: ApplicationDeps) {}

  async execute(userId: string, input: unknown): Promise<JobApplication> {
    const now = this.deps.clock();
    const { problems, value } = validateCreateApplication(input, now);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    let origin: ApplicationOrigin = "MANUAL";
    let jobPostingId: string | null = null;
    let sourceMatchId: string | null = null;

    if (value.matchId) {
      const match = await this.deps.matchResultRepository.findById(value.matchId);
      if (!match || match.userId !== userId) {
        throw new NotFoundError("Match not found");
      }
      // A client that names the job it is applying to must send that job's
      // match; a stale match from another posting is refused instead of
      // silently tracking the wrong role.
      if (value.jobPostingId && value.jobPostingId !== match.jobId) {
        throw new ValidationError("matchId belongs to a different job posting than jobPostingId", {
          jobPostingId: value.jobPostingId,
          matchJobPostingId: match.jobId,
        });
      }
      origin = "RECOMMENDATION";
      sourceMatchId = match.id;
      jobPostingId = match.jobId;
    } else if (value.jobPostingId) {
      origin = "JOB_POSTING";
      jobPostingId = value.jobPostingId;
    }

    let snapshot: Partial<EditableApplicationFields> = {};
    if (jobPostingId) {
      const job = await this.deps.jobPostingRepository.findById(jobPostingId);
      if (!job) {
        throw new NotFoundError("Job posting not found");
      }
      snapshot = snapshotFromJob(job);
    }

    // Values the user typed win over the posting snapshot.
    const fields = { ...snapshot, ...value.fields };
    const status = value.status ?? "PLANNED";

    if (!fields.companyName && !fields.jobTitle) {
      throw new ValidationError("companyName or jobTitle is required");
    }
    if (fields.appliedAt && PRE_SUBMISSION_STATUSES.includes(status)) {
      throw new ValidationError(`appliedAt cannot be set while the application is ${status}`);
    }

    if (!value.allowDuplicate) {
      const duplicate = await this.deps.jobApplicationRepository.findActiveDuplicate(userId, {
        jobPostingId,
        normalizedCompany: fields.companyName?.trim().toLowerCase() ?? null,
        normalizedTitle: fields.jobTitle?.trim().toLowerCase() ?? null,
      });
      if (duplicate) {
        throw new ConflictError("An active application for this opportunity already exists", {
          existingApplicationId: duplicate.id,
        });
      }
    }

    const timestamp = now.toISOString();
    const application: JobApplication = {
      id: this.deps.idGenerator(),
      userId,
      companyName: fields.companyName ?? null,
      companyWebsite: fields.companyWebsite ?? null,
      industry: fields.industry ?? null,
      jobTitle: fields.jobTitle ?? null,
      jobDescription: fields.jobDescription ?? null,
      jobLocation: fields.jobLocation ?? null,
      employmentType: fields.employmentType ?? null,
      workArrangement: fields.workArrangement ?? null,
      salary: fields.salary ?? { min: null, max: null, currency: null },
      jobUrl: fields.jobUrl ?? null,
      jobPostingId,
      sourceMatchId,
      origin,
      source: fields.source ?? null,
      status,
      archivedFromStatus: null,
      priority: fields.priority ?? "MEDIUM",
      tags: fields.tags ?? [],
      notes: fields.notes ?? null,
      contacts: fields.contacts ?? [],
      documents: fields.documents ?? [],
      // Not defaulted to "now" on create: a user logging an application
      // they sent last week without a date must not get a fabricated one.
      appliedAt: fields.appliedAt ?? null,
      lastActivityAt: timestamp,
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };

    const initialStatus: StatusChange = {
      id: this.deps.idGenerator(),
      applicationId: application.id,
      userId,
      fromStatus: null,
      toStatus: status,
      source: "USER",
      actorUserId: userId,
      note: null,
      changedAt: timestamp,
    };

    await this.deps.jobApplicationRepository.create(application, initialStatus);
    await auditApplicationEvent(this.deps, "APPLICATION_CREATED", userId, {
      applicationId: application.id,
      origin,
      status,
    });
    return application;
  }
}
