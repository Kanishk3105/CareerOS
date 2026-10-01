import { AnswerSource, ApplicationSubmission, JobQuestion, SubmissionSnapshot } from "../../domain/apply/types";
import { ApplicationDocumentReference, JobApplication, StatusChange } from "../../domain/applications/types";
import { JobPosting } from "../../domain/matching/types";
import { EmploymentType } from "../../domain/profile/types";
import { ConflictError, NotFoundError, ValidationError } from "../../common/errors";
import { profileAnswer, validateAnswer } from "../../services/apply/questionCatalog";
import { computeMatch } from "../../services/matching/matchingService";
import { EMPLOYMENT_TYPES } from "../../services/applications/validation";
import { writeAudit } from "../auth/audit";
import { toView as resumeView, ResumeView } from "../resumes/resumeUseCases";
import { CareerContext, CareerContextDeps, loadCareerContext } from "../career/careerContext";

/** Statuses that mean the user has already applied for this role. */
const SUBMITTED = ["APPLIED", "SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN"];

export type QuestionStatus = "KNOWN" | "CONFIRM" | "MISSING" | "OPTIONAL";

export interface PreparedQuestion extends JobQuestion {
  answer: string | null;
  source: AnswerSource | null;
  status: QuestionStatus;
  savedAt: string | null;
}

export interface PreparedField {
  value: string | null;
  source: "PROFILE" | "ACCOUNT" | null;
}

export interface EasyApplyPreparation {
  job: JobPosting;
  existingApplication: { id: string; status: string } | null;
  alreadySubmitted: boolean;
  applicant: { name: PreparedField; email: PreparedField; phone: PreparedField; location: PreparedField; links: Record<string, string> };
  resumes: ResumeView[];
  defaultResumeId: string | null;
  questions: PreparedQuestion[];
  match: { score: number; recommendation: string } | null;
  readiness: { ready: boolean; blockers: string[]; known: number; toConfirm: number; toAnswer: number };
  channel: { key: "CAREEROS_CATALOG"; developmentData: boolean };
}

function liveApplicationFor(applications: JobApplication[], job: JobPosting): JobApplication | null {
  const company = job.company.trim().toLowerCase();
  const title = job.title.trim().toLowerCase();
  return (
    applications.find((a) => a.status !== "ARCHIVED" && a.jobPostingId === job.id) ??
    applications.find((a) => a.status !== "ARCHIVED" && a.companyName?.trim().toLowerCase() === company && a.jobTitle?.trim().toLowerCase() === title) ??
    null
  );
}

function applicantOf(ctx: CareerContext) {
  const p = ctx.profile;
  const location = p ? [p.location.city, p.location.country].filter(Boolean).join(", ") : "";
  const links = Object.fromEntries(Object.entries(p?.links ?? {}).filter(([, v]) => !!v)) as Record<string, string>;
  return {
    name: { value: p?.displayName.trim() || null, source: p?.displayName.trim() ? ("PROFILE" as const) : null },
    email: p?.contact.email ? { value: p.contact.email, source: "PROFILE" as const } : { value: ctx.accountEmail, source: ctx.accountEmail ? ("ACCOUNT" as const) : null },
    phone: { value: p?.contact.phone ?? null, source: p?.contact.phone ? ("PROFILE" as const) : null },
    location: { value: location || null, source: location ? ("PROFILE" as const) : null },
    links,
  };
}

function prepareQuestions(ctx: CareerContext, questions: JobQuestion[]): PreparedQuestion[] {
  const saved = new Map(ctx.answers.map((a) => [a.questionKey, a]));
  return questions.map((q) => {
    const fromProfile = profileAnswer(q.key, ctx.profile);
    const memory = q.reusable ? saved.get(q.key) : undefined;
    const answer = fromProfile ?? memory?.answer ?? null;
    const source: AnswerSource | null = fromProfile ? "PROFILE" : memory ? "SAVED_ANSWER" : null;
    const status: QuestionStatus = answer === null ? (q.required ? "MISSING" : "OPTIONAL") : q.sensitive ? "CONFIRM" : "KNOWN";
    return { ...q, answer, source, status, savedAt: memory?.updatedAt ?? null };
  });
}

function blockersOf(applicant: ReturnType<typeof applicantOf>, hasResume: boolean): string[] {
  const blockers: string[] = [];
  if (!applicant.name.value) blockers.push("Add your name to your profile.");
  if (!applicant.email.value) blockers.push("Add a contact email.");
  if (!hasResume) blockers.push("Upload a resume.");
  return blockers;
}

async function loadJob(deps: CareerContextDeps, jobId: string): Promise<JobPosting> {
  const job = await deps.jobPostingRepository.findById(jobId);
  if (!job) throw new NotFoundError("Job posting not found");
  return job;
}

/**
 * What applying to this exact posting will send: who you are, which
 * resume, and every question — answered from the profile or a saved
 * answer where CareerOS knows it, flagged where the user must confirm
 * (sensitive) or answer (unknown). Reads only; nothing is created.
 */
export class PrepareEasyApplyUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string, jobId: string): Promise<EasyApplyPreparation> {
    const [job, ctx, applications] = await Promise.all([loadJob(this.deps, jobId), loadCareerContext(this.deps, userId), this.deps.jobApplicationRepository.listAllForUser(userId)]);
    const existing = liveApplicationFor(applications, job);
    const counts = await this.deps.resumeRepository.usageCounts(userId);
    const resumes = ctx.resumes.map((r) => resumeView(r, counts.get(r.id) ?? 0));
    const primary = ctx.resumes.find((r) => r.isPrimary) ?? ctx.resumes[0] ?? null;
    const applicant = applicantOf(ctx);
    const questions = prepareQuestions(ctx, job.questions ?? []);
    const blockers = blockersOf(applicant, !!primary);
    if (job.status !== "ACTIVE") blockers.unshift("This posting is no longer accepting applications.");
    const match = ctx.careerProfile ? computeMatch(ctx.careerProfile, ctx.memory, job) : null;
    return {
      job,
      existingApplication: existing ? { id: existing.id, status: existing.status } : null,
      alreadySubmitted: !!existing && SUBMITTED.includes(existing.status),
      applicant,
      resumes,
      defaultResumeId: primary?.id ?? null,
      questions,
      match: match ? { score: match.score, recommendation: match.recommendation } : null,
      readiness: {
        ready: blockers.length === 0 && questions.every((q) => q.status !== "MISSING"),
        blockers,
        known: questions.filter((q) => q.status === "KNOWN").length,
        toConfirm: questions.filter((q) => q.status === "CONFIRM").length,
        toAnswer: questions.filter((q) => q.status === "MISSING").length,
      },
      channel: { key: "CAREEROS_CATALOG", developmentData: job.source === "dev-seed" },
    };
  }
}

interface SubmitInput {
  resumeId: string;
  answers: Record<string, string>;
  remember: string[];
  confirmedSensitive: string[];
  idempotencyKey: string;
  matchId: string | null;
}

function parseSubmit(input: unknown): SubmitInput {
  const body = (input ?? {}) as Record<string, unknown>;
  const problems: string[] = [];
  const allowed = ["resumeId", "answers", "remember", "confirmedSensitive", "idempotencyKey", "matchId"];
  const unknown = Object.keys(body).filter((k) => !allowed.includes(k));
  if (unknown.length) problems.push(`Unknown fields: ${unknown.join(", ")}`);
  if (typeof body.resumeId !== "string" || !body.resumeId) problems.push("resumeId is required");
  if (typeof body.idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{8,100}$/.test(body.idempotencyKey)) problems.push("idempotencyKey must be 8–100 letters, digits, - or _");
  const answers = body.answers ?? {};
  if (typeof answers !== "object" || Array.isArray(answers) || Object.values(answers as object).some((v) => typeof v !== "string")) problems.push("answers must map question keys to strings");
  const stringList = (value: unknown, name: string) => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
      problems.push(`${name} must be a list of question keys`);
      return [];
    }
    return value as string[];
  };
  const remember = stringList(body.remember, "remember");
  const confirmedSensitive = stringList(body.confirmedSensitive, "confirmedSensitive");
  if (body.matchId !== undefined && body.matchId !== null && typeof body.matchId !== "string") problems.push("matchId must be a string");
  if (problems.length) throw new ValidationError(problems.join("; "));
  return {
    resumeId: body.resumeId as string,
    answers: Object.fromEntries(Object.entries(answers as Record<string, string>).map(([k, v]) => [k, v.trim()])),
    remember,
    confirmedSensitive,
    idempotencyKey: body.idempotencyKey as string,
    matchId: (body.matchId as string | undefined) ?? null,
  };
}

function normalizeEmploymentType(raw: string): EmploymentType | null {
  const candidate = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  return EMPLOYMENT_TYPES.includes(candidate as EmploymentType) ? (candidate as EmploymentType) : null;
}

export interface SubmitResult {
  application: JobApplication;
  submission: ApplicationSubmission;
  replayed: boolean;
  savedAnswers: string[];
}

/**
 * Submits an application to the exact posting in the URL. The application
 * is only reported as applied after the application, its status change
 * and the submission snapshot have been committed together. Sensitive
 * answers (legal, compensation, demographic) must be explicitly confirmed
 * by the user in this request. Retrying with the same idempotency key
 * returns the original submission instead of applying twice.
 */
export class SubmitEasyApplyUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string, jobId: string, input: unknown): Promise<SubmitResult> {
    const req = parseSubmit(input);

    const replay = await this.deps.jobApplicationRepository.findSubmissionByIdempotencyKey(userId, req.idempotencyKey);
    if (replay) {
      if (replay.jobPostingId !== jobId) throw new ConflictError("This request id was already used for a different job");
      const application = await this.deps.jobApplicationRepository.findById(replay.applicationId);
      return { application: application!, submission: replay, replayed: true, savedAnswers: [] };
    }

    const [job, ctx, applications] = await Promise.all([loadJob(this.deps, jobId), loadCareerContext(this.deps, userId), this.deps.jobApplicationRepository.listAllForUser(userId)]);
    if (job.status !== "ACTIVE") throw new ValidationError("This posting is no longer accepting applications");

    const existing = liveApplicationFor(applications, job);
    if (existing && SUBMITTED.includes(existing.status)) {
      throw new ConflictError("You've already applied to this role", { existingApplicationId: existing.id });
    }

    const resume = ctx.resumes.find((r) => r.id === req.resumeId);
    if (!resume) throw new NotFoundError("Resume not found");

    const applicant = applicantOf(ctx);
    const blockers = blockersOf(applicant, true);
    if (blockers.length) throw new ValidationError(blockers.join(" "), { blockers });

    if (req.matchId) {
      const match = await this.deps.matchResultRepository.findById(req.matchId);
      if (!match || match.userId !== userId) throw new NotFoundError("Match not found");
      if (match.jobId !== job.id) throw new ValidationError("matchId belongs to a different job posting", { jobPostingId: job.id, matchJobPostingId: match.jobId });
    }

    // Every answer must belong to a question this posting asks.
    const questions = job.questions ?? [];
    const byKey = new Map(questions.map((q) => [q.key, q]));
    const stray = Object.keys(req.answers).filter((k) => !byKey.has(k));
    if (stray.length) throw new ValidationError(`These questions aren't part of this application: ${stray.join(", ")}`);

    const prepared = new Map(prepareQuestions(ctx, questions).map((q) => [q.key, q]));
    const problems: string[] = [];
    const missing: string[] = [];
    const needsConfirmation: string[] = [];
    const finalAnswers: SubmissionSnapshot["answers"] = [];
    for (const q of questions) {
      const answer = req.answers[q.key] ?? "";
      if (!answer) {
        if (q.required) missing.push(q.key);
        continue;
      }
      const problem = validateAnswer(q, answer);
      if (problem) problems.push(problem);
      if (q.sensitive && !req.confirmedSensitive.includes(q.key)) needsConfirmation.push(q.key);
      const known = prepared.get(q.key);
      finalAnswers.push({ key: q.key, label: q.label, answer, source: known?.answer === answer && known.source ? known.source : "ENTERED" });
    }
    if (missing.length || problems.length || needsConfirmation.length) {
      const messages = [...problems];
      if (missing.length) messages.unshift(`${missing.length} required question${missing.length === 1 ? " is" : "s are"} unanswered`);
      if (needsConfirmation.length) messages.push("Confirm your sensitive answers before submitting");
      throw new ValidationError(messages.join("; "), { missing, needsConfirmation, problems });
    }

    const now = this.deps.clock().toISOString();
    const resumeRef: ApplicationDocumentReference = { type: "RESUME", referenceId: resume.id, versionId: String(resume.version), url: null, label: resume.label };
    const base: JobApplication = existing ?? {
      id: this.deps.idGenerator(),
      userId,
      companyName: job.company,
      companyWebsite: null,
      industry: null,
      jobTitle: job.title,
      jobDescription: null,
      jobLocation: job.location,
      employmentType: normalizeEmploymentType(job.employmentType),
      workArrangement: job.workArrangement ?? null,
      salary: { min: null, max: null, currency: null },
      jobUrl: null,
      jobPostingId: job.id,
      sourceMatchId: req.matchId,
      origin: req.matchId ? "RECOMMENDATION" : "JOB_POSTING",
      source: null,
      status: "PLANNED",
      archivedFromStatus: null,
      priority: "MEDIUM",
      tags: [],
      notes: null,
      contacts: [],
      documents: [],
      appliedAt: null,
      lastActivityAt: now,
      version: 0,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    const application: JobApplication = {
      ...base,
      // A saved record for this role is completed, not duplicated; it now points at the exact posting.
      jobPostingId: job.id,
      sourceMatchId: base.sourceMatchId ?? req.matchId,
      source: "CareerOS Easy Apply",
      status: "APPLIED",
      appliedAt: now,
      documents: [...base.documents.filter((d) => d.type !== "RESUME"), resumeRef],
      lastActivityAt: now,
      version: base.version + 1,
      updatedAt: now,
    };
    const statusChange: StatusChange = {
      id: this.deps.idGenerator(),
      applicationId: application.id,
      userId,
      fromStatus: existing ? existing.status : null,
      toStatus: "APPLIED",
      source: "USER",
      actorUserId: userId,
      note: "Submitted with Easy Apply",
      changedAt: now,
    };
    const submission: ApplicationSubmission = {
      id: this.deps.idGenerator(),
      userId,
      applicationId: application.id,
      jobPostingId: job.id,
      resumeId: resume.id,
      channel: "CAREEROS_CATALOG",
      snapshot: {
        applicant: {
          name: applicant.name.value!,
          email: applicant.email.value!,
          phone: applicant.phone.value,
          location: applicant.location.value,
          links: applicant.links,
        },
        resume: { id: resume.id, label: resume.label, fileName: resume.fileName, version: resume.version },
        answers: finalAnswers,
        job: { id: job.id, title: job.title, company: job.company, location: job.location, version: job.version },
      },
      idempotencyKey: req.idempotencyKey,
      createdAt: now,
    };

    let committed: boolean;
    try {
      committed = await this.deps.jobApplicationRepository.submit({ application, expectedVersion: existing ? existing.version : null, statusChange, submission });
    } catch (err) {
      // A concurrent retry with the same key won the race: answer with its result.
      if (err instanceof Error && /UNIQUE constraint failed: application_submissions/.test(err.message)) {
        return this.execute(userId, jobId, input);
      }
      throw err;
    }
    if (!committed) throw new ConflictError("This application changed while you were applying. Review it and try again.");

    // Remember answers the user asked to keep (shared questions only), and note reuse of saved ones.
    const savedAnswers: string[] = [];
    for (const key of req.remember) {
      const q = byKey.get(key);
      const answer = req.answers[key];
      if (!q || !q.reusable || q.key.startsWith("job:") || !answer || prepared.get(key)?.source === "PROFILE") continue;
      await this.deps.answerRepository.upsert({ id: this.deps.idGenerator(), userId, questionKey: key, label: q.label, answer, category: q.category, sensitive: q.sensitive, useCount: 0, lastUsedAt: null, version: 1, createdAt: now, updatedAt: now });
      savedAnswers.push(key);
    }
    await this.deps.answerRepository.markUsed(
      userId,
      finalAnswers.filter((a) => a.source === "SAVED_ANSWER" || savedAnswers.includes(a.key)).map((a) => a.key),
      now
    );

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "EASY_APPLY_SUBMITTED",
      userId,
      outcome: "success",
      metadata: { applicationId: application.id, jobPostingId: job.id, resumeId: resume.id, answered: finalAnswers.length, savedAnswers: savedAnswers.length, completedSavedApplication: !!existing },
    });
    return { application, submission, replayed: false, savedAnswers };
  }
}

export class ListSubmissionsUseCase {
  constructor(private readonly deps: CareerContextDeps) {}

  async execute(userId: string, applicationId: string): Promise<ApplicationSubmission[]> {
    const application = await this.deps.jobApplicationRepository.findById(applicationId);
    if (!application || application.userId !== userId || application.deletedAt) throw new NotFoundError("Application not found");
    return this.deps.jobApplicationRepository.listSubmissions(applicationId);
  }
}
