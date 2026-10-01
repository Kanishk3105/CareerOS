import {
  INTERVIEW_TYPES,
  InterviewPrep,
  InterviewType,
  MockInterview,
  PracticeAttempt,
  PrepQuestion,
  PrepStatus,
  PrepTopic,
} from "../../domain/interviews/types";
import { ConflictError, NotFoundError, ValidationError } from "../../common/errors";
import { InterviewRepository } from "../../repositories/sqlite/interviewRepository";
import { JobApplicationRepository } from "../../repositories/applications/types";
import { JobPostingRepository } from "../../repositories/types";
import { UserProfileRepository } from "../../repositories/profile/types";
import { AuditEventRepository } from "../../repositories/auth/types";
import { writeAudit } from "../auth/audit";
import { buildPlan, PlanContext } from "../../services/interviews/planService";
import { checkAnswer } from "../../services/interviews/feedbackService";
import { latestAttempts, prepReadiness, TopicProgress, topicProgress } from "../../services/interviews/prepReadinessService";
import { Readiness } from "../../services/readiness/readinessService";

export interface InterviewDeps {
  interviewRepository: InterviewRepository;
  jobApplicationRepository: JobApplicationRepository;
  jobPostingRepository: JobPostingRepository;
  userProfileRepository: UserProfileRepository;
  auditEventRepository: AuditEventRepository;
  clock: () => Date;
  idGenerator: () => string;
}

const OWN_TOPIC: PrepTopic = { key: "own", kind: "OWN", title: "Your own questions", reason: "Questions you added — ones you expect, or found in your research.", source: "USER" };
const MAX_ANSWER = 8000;

type Body = Record<string, unknown>;
const asBody = (input: unknown): Body => (input && typeof input === "object" && !Array.isArray(input) ? (input as Body) : {});

function rejectUnknown(body: Body, allowed: string[]) {
  const unknown = Object.keys(body).filter((k) => !allowed.includes(k));
  if (unknown.length) throw new ValidationError(`Unknown fields: ${unknown.join(", ")}`);
}

function parseType(value: unknown): InterviewType {
  if (typeof value !== "string" || !INTERVIEW_TYPES.includes(value as InterviewType)) throw new ValidationError(`interviewType must be one of: ${INTERVIEW_TYPES.join(", ")}`);
  return value as InterviewType;
}

function parseDate(value: unknown, name: string): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) throw new ValidationError(`${name} must be a date`);
  return new Date(value).toISOString();
}

function parseText(value: unknown, name: string, max: number, required: boolean): string | null {
  if (value === undefined || value === null || value === "") {
    if (required) throw new ValidationError(`${name} is required`);
    return null;
  }
  if (typeof value !== "string" || !value.trim()) throw new ValidationError(`${name} must be text`);
  if (value.length > max) throw new ValidationError(`${name} must be at most ${max} characters`);
  return value.trim();
}

export interface PrepSummary extends InterviewPrep {
  readiness: { met: number; total: number };
  questionsAnswered: number;
}

export interface PrepDetail {
  prep: InterviewPrep;
  topics: Array<PrepTopic & TopicProgress>;
  questions: Array<PrepQuestion & { attempts: number; latestConfidence: number | null }>;
  attempts: PracticeAttempt[];
  mocks: Array<MockInterview & { answered: number }>;
  readiness: Readiness;
  application: { id: string; status: string; exists: boolean } | null;
}

/** SRS-006: preparation plans, practice and mock interviews, all owned by the user who made them. */
export class InterviewService {
  constructor(private readonly deps: InterviewDeps) {}

  private async audit(eventType: string, userId: string, metadata: Record<string, unknown>) {
    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, { eventType, userId, outcome: "success", metadata });
  }

  /** Same 404 for missing, deleted and someone else's prep. */
  private async owned(userId: string, prepId: string): Promise<InterviewPrep> {
    const prep = await this.deps.interviewRepository.findById(prepId);
    if (!prep || prep.userId !== userId || prep.deletedAt) throw new NotFoundError("Interview preparation not found");
    return prep;
  }

  private async planContext(userId: string, company: string, role: string, interviewType: InterviewType, jobPostingId: string | null): Promise<PlanContext> {
    const [job, profile] = await Promise.all([jobPostingId ? this.deps.jobPostingRepository.findById(jobPostingId) : null, this.deps.userProfileRepository.findByUserId(userId)]);
    return {
      company,
      role,
      interviewType,
      requiredSkills: job?.requiredSkills ?? [],
      preferredSkills: job?.preferredSkills ?? [],
      profile: profile
        ? {
            skills: profile.skills.map((s) => s.name),
            experience: profile.experience.map((e) => ({ role: e.role, organization: e.organization })),
            projects: profile.projects.map((p) => ({ name: p.name })),
            achievements: profile.achievements,
          }
        : null,
    };
  }

  private toQuestions(prepId: string, userId: string, planned: ReturnType<typeof buildPlan>["questions"], startAt: number, now: string): PrepQuestion[] {
    return planned.map((q, i) => ({ id: this.deps.idGenerator(), prepId, userId, topicKey: q.topicKey, text: q.text, source: q.source, hint: q.hint, hidden: false, position: startAt + i, createdAt: now }));
  }

  async create(userId: string, input: unknown): Promise<PrepDetail> {
    const body = asBody(input);
    rejectUnknown(body, ["applicationId", "company", "role", "interviewType", "interviewAt", "notes"]);
    const interviewType = parseType(body.interviewType);
    let interviewAt = parseDate(body.interviewAt, "interviewAt");
    const notes = parseText(body.notes, "notes", 4000, false);
    let company: string;
    let role: string;
    let applicationId: string | null = null;
    let jobPostingId: string | null = null;

    if (body.applicationId !== undefined && body.applicationId !== null) {
      if (typeof body.applicationId !== "string") throw new ValidationError("applicationId must be a string");
      const app = await this.deps.jobApplicationRepository.findById(body.applicationId);
      if (!app || app.userId !== userId || app.deletedAt) throw new NotFoundError("Application not found");
      const existing = await this.deps.interviewRepository.findActiveForApplication(userId, app.id);
      if (existing) throw new ConflictError("You're already preparing for this interview", { existingPrepId: existing.id });
      applicationId = app.id;
      jobPostingId = app.jobPostingId;
      company = parseText(body.company, "company", 200, false) ?? app.companyName ?? "the company";
      role = parseText(body.role, "role", 200, false) ?? app.jobTitle ?? "the role";
      if (!interviewAt) {
        // The application's next open interview deadline, if it has one.
        const deadlines = await this.deps.jobApplicationRepository.listDeadlines(app.id);
        const next = deadlines.filter((d) => d.type === "INTERVIEW" && !d.completedAt).sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0];
        interviewAt = next ? next.dueAt : null;
      }
    } else {
      company = parseText(body.company, "company", 200, true)!;
      role = parseText(body.role, "role", 200, true)!;
    }

    const now = this.deps.clock().toISOString();
    const plan = buildPlan(await this.planContext(userId, company, role, interviewType, jobPostingId));
    const prep: InterviewPrep = {
      id: this.deps.idGenerator(),
      userId,
      applicationId,
      jobPostingId,
      company,
      role,
      interviewType,
      interviewAt,
      notes,
      status: "ACTIVE",
      topics: plan.topics,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await this.deps.interviewRepository.create(prep, this.toQuestions(prep.id, userId, plan.questions, 0, now));
    await this.audit("INTERVIEW_PREP_CREATED", userId, { prepId: prep.id, applicationId, interviewType });
    return this.detail(userId, prep.id);
  }

  async list(userId: string): Promise<PrepSummary[]> {
    const preps = await this.deps.interviewRepository.listByUser(userId);
    return Promise.all(
      preps.map(async (prep) => {
        const [questions, attempts, mocks] = await Promise.all([
          this.deps.interviewRepository.listQuestions(prep.id),
          this.deps.interviewRepository.listAttempts(prep.id),
          this.deps.interviewRepository.listMocks(prep.id),
        ]);
        const r = prepReadiness(prep, questions, attempts, mocks);
        return { ...prep, readiness: { met: r.met, total: r.total }, questionsAnswered: latestAttempts(attempts).size };
      })
    );
  }

  async detail(userId: string, prepId: string): Promise<PrepDetail> {
    const prep = await this.owned(userId, prepId);
    const [questions, attempts, mocks, app] = await Promise.all([
      this.deps.interviewRepository.listQuestions(prep.id),
      this.deps.interviewRepository.listAttempts(prep.id),
      this.deps.interviewRepository.listMocks(prep.id),
      prep.applicationId ? this.deps.jobApplicationRepository.findById(prep.applicationId) : null,
    ]);
    const progress = topicProgress(prep, questions, attempts);
    const latest = latestAttempts(attempts);
    return {
      prep,
      topics: prep.topics.map((t) => ({ ...t, ...progress.find((p) => p.key === t.key)! })),
      questions: questions.map((q) => ({ ...q, attempts: attempts.filter((a) => a.questionId === q.id).length, latestConfidence: latest.get(q.id)?.confidence ?? null })),
      attempts,
      mocks: mocks.map((m) => ({ ...m, answered: new Set(attempts.filter((a) => a.mockId === m.id).map((a) => a.questionId)).size })),
      readiness: prepReadiness(prep, questions, attempts, mocks),
      // The application stays authoritative; a deleted one is reported, not hidden.
      application: prep.applicationId ? { id: prep.applicationId, status: app && !app.deletedAt ? app.status : "DELETED", exists: !!app && !app.deletedAt } : null,
    };
  }

  async update(userId: string, prepId: string, input: unknown): Promise<PrepDetail> {
    const body = asBody(input);
    rejectUnknown(body, ["interviewType", "interviewAt", "notes", "status", "version"]);
    if (typeof body.version !== "number") throw new ValidationError("version is required");
    const prep = await this.owned(userId, prepId);
    if (prep.version !== body.version) throw new ConflictError("This preparation changed since you loaded it", { currentVersion: prep.version });

    const next: InterviewPrep = { ...prep };
    const now = this.deps.clock().toISOString();
    let added: PrepQuestion[] = [];
    if (body.status !== undefined) {
      if (body.status !== "ACTIVE" && body.status !== "COMPLETED") throw new ValidationError("status must be ACTIVE or COMPLETED");
      if (body.status === prep.status) throw new ValidationError(`The preparation is already ${prep.status.toLowerCase()}`);
      next.status = body.status as PrepStatus;
    }
    if (body.interviewAt !== undefined) next.interviewAt = parseDate(body.interviewAt, "interviewAt");
    if (body.notes !== undefined) next.notes = parseText(body.notes, "notes", 4000, false);
    if (body.interviewType !== undefined) {
      next.interviewType = parseType(body.interviewType);
      if (next.interviewType !== prep.interviewType) {
        // Add what the new type needs; keep everything already practised.
        const plan = buildPlan(await this.planContext(userId, prep.company, prep.role, next.interviewType, prep.jobPostingId));
        const existing = await this.deps.interviewRepository.listQuestions(prep.id);
        const known = new Set(existing.map((q) => `${q.topicKey}|${q.text}`));
        next.topics = [...prep.topics, ...plan.topics.filter((t) => !prep.topics.some((p) => p.key === t.key))];
        added = this.toQuestions(prep.id, userId, plan.questions.filter((q) => !known.has(`${q.topicKey}|${q.text}`)), existing.length, now);
      }
    }
    next.version = prep.version + 1;
    next.updatedAt = now;
    if (!(await this.deps.interviewRepository.update(next, prep.version))) throw new ConflictError("This preparation changed since you loaded it", { currentVersion: prep.version });
    for (const q of added) await this.deps.interviewRepository.addQuestion(q);
    await this.audit("INTERVIEW_PREP_UPDATED", userId, { prepId, fields: Object.keys(body).filter((k) => k !== "version") });
    return this.detail(userId, prepId);
  }

  async remove(userId: string, prepId: string): Promise<void> {
    await this.owned(userId, prepId);
    await this.deps.interviewRepository.delete(prepId, this.deps.clock().toISOString());
    await this.audit("INTERVIEW_PREP_DELETED", userId, { prepId });
  }

  async addQuestion(userId: string, prepId: string, input: unknown): Promise<PrepQuestion> {
    const body = asBody(input);
    rejectUnknown(body, ["text", "topicKey"]);
    const prep = await this.owned(userId, prepId);
    const text = parseText(body.text, "text", 500, true)!;
    const topicKey = typeof body.topicKey === "string" ? body.topicKey : OWN_TOPIC.key;
    if (topicKey !== OWN_TOPIC.key && !prep.topics.some((t) => t.key === topicKey)) throw new ValidationError("topicKey isn't part of this preparation");
    if (topicKey === OWN_TOPIC.key && !prep.topics.some((t) => t.key === OWN_TOPIC.key)) {
      const next = { ...prep, topics: [...prep.topics, OWN_TOPIC], version: prep.version + 1, updatedAt: this.deps.clock().toISOString() };
      if (!(await this.deps.interviewRepository.update(next, prep.version))) throw new ConflictError("This preparation changed — try again");
    }
    const existing = await this.deps.interviewRepository.listQuestions(prepId);
    const question: PrepQuestion = { id: this.deps.idGenerator(), prepId, userId, topicKey, text, source: "USER", hint: null, hidden: false, position: existing.length, createdAt: this.deps.clock().toISOString() };
    await this.deps.interviewRepository.addQuestion(question);
    return question;
  }

  async setQuestionHidden(userId: string, prepId: string, questionId: string, input: unknown): Promise<PrepQuestion> {
    const body = asBody(input);
    rejectUnknown(body, ["hidden"]);
    if (typeof body.hidden !== "boolean") throw new ValidationError("hidden must be true or false");
    await this.owned(userId, prepId);
    const question = (await this.deps.interviewRepository.listQuestions(prepId)).find((q) => q.id === questionId);
    if (!question) throw new NotFoundError("Question not found");
    await this.deps.interviewRepository.setQuestionHidden(questionId, body.hidden);
    return { ...question, hidden: body.hidden };
  }

  async practise(userId: string, prepId: string, questionId: string, input: unknown): Promise<PracticeAttempt> {
    const body = asBody(input);
    rejectUnknown(body, ["answer", "durationSeconds", "confidence", "mockId"]);
    const prep = await this.owned(userId, prepId);
    if (prep.status !== "ACTIVE") throw new ValidationError("This preparation is completed — reopen it to keep practising");
    const question = (await this.deps.interviewRepository.listQuestions(prepId)).find((q) => q.id === questionId);
    if (!question) throw new NotFoundError("Question not found");
    if (typeof body.answer !== "string" || !body.answer.trim()) throw new ValidationError("Write an answer before submitting");
    if (body.answer.length > MAX_ANSWER) throw new ValidationError(`Answers must be at most ${MAX_ANSWER} characters`);
    const duration = body.durationSeconds ?? null;
    if (duration !== null && (typeof duration !== "number" || !Number.isInteger(duration) || duration < 0 || duration > 7200)) throw new ValidationError("durationSeconds must be a whole number of seconds");
    const confidence = parseConfidence(body.confidence);
    let mockId: string | null = null;
    if (body.mockId !== undefined && body.mockId !== null) {
      const mock = typeof body.mockId === "string" ? await this.deps.interviewRepository.findMock(body.mockId) : null;
      if (!mock || mock.prepId !== prepId || mock.userId !== userId) throw new NotFoundError("Mock interview not found");
      if (mock.status !== "IN_PROGRESS") throw new ValidationError("This mock interview has ended");
      if (!mock.questionIds.includes(questionId)) throw new ValidationError("That question isn't part of this mock interview");
      mockId = mock.id;
    }
    const topic = prep.topics.find((t) => t.key === question.topicKey) ?? OWN_TOPIC;
    const attempt: PracticeAttempt = {
      id: this.deps.idGenerator(),
      prepId,
      questionId,
      userId,
      mockId,
      answer: body.answer.trim(),
      durationSeconds: duration as number | null,
      confidence,
      feedback: checkAnswer(body.answer, { kind: topic.kind, skill: topic.kind === "SKILL" ? topic.title : undefined }),
      createdAt: this.deps.clock().toISOString(),
    };
    await this.deps.interviewRepository.addAttempt(attempt);
    return attempt;
  }

  async rate(userId: string, prepId: string, attemptId: string, input: unknown): Promise<PracticeAttempt> {
    const body = asBody(input);
    rejectUnknown(body, ["confidence"]);
    await this.owned(userId, prepId);
    const attempt = await this.deps.interviewRepository.findAttempt(attemptId);
    if (!attempt || attempt.prepId !== prepId || attempt.userId !== userId) throw new NotFoundError("Practice answer not found");
    const confidence = parseConfidence(body.confidence);
    if (confidence === null) throw new ValidationError("confidence is required");
    await this.deps.interviewRepository.setAttemptConfidence(attemptId, confidence);
    return { ...attempt, confidence };
  }

  /** Starts a mock: least-practised questions first, spread across topics. Any unfinished mock is abandoned. */
  async startMock(userId: string, prepId: string, input: unknown): Promise<{ mock: MockInterview; questions: PrepQuestion[] }> {
    const body = asBody(input);
    rejectUnknown(body, ["questionCount", "secondsPerQuestion"]);
    const prep = await this.owned(userId, prepId);
    if (prep.status !== "ACTIVE") throw new ValidationError("This preparation is completed — reopen it to run a mock interview");
    const count = body.questionCount ?? 5;
    const seconds = body.secondsPerQuestion ?? 120;
    if (typeof count !== "number" || !Number.isInteger(count) || count < 3 || count > 8) throw new ValidationError("questionCount must be between 3 and 8");
    if (typeof seconds !== "number" || !Number.isInteger(seconds) || seconds < 60 || seconds > 600) throw new ValidationError("secondsPerQuestion must be between 60 and 600");
    const [questions, attempts, mocks] = await Promise.all([
      this.deps.interviewRepository.listQuestions(prepId),
      this.deps.interviewRepository.listAttempts(prepId),
      this.deps.interviewRepository.listMocks(prepId),
    ]);
    const visible = questions.filter((q) => !q.hidden);
    if (visible.length < 3) throw new ValidationError("Add at least three questions to run a mock interview");
    const practiced = (q: PrepQuestion) => attempts.filter((a) => a.questionId === q.id).length;
    // Round-robin across topics, least-practised (then earliest) first in each.
    const byTopic = prep.topics.map((t) => visible.filter((q) => q.topicKey === t.key).sort((a, b) => practiced(a) - practiced(b) || a.position - b.position));
    const picked: PrepQuestion[] = [];
    for (let round = 0; picked.length < Math.min(count, visible.length); round++) {
      for (const list of byTopic) {
        if (list[round] && picked.length < count) picked.push(list[round]!);
      }
      if (round > visible.length) break;
    }
    const now = this.deps.clock().toISOString();
    for (const m of mocks.filter((m) => m.status === "IN_PROGRESS")) await this.deps.interviewRepository.updateMock({ ...m, status: "ABANDONED", completedAt: now });
    const mock: MockInterview = { id: this.deps.idGenerator(), prepId, userId, questionIds: picked.map((q) => q.id), secondsPerQuestion: seconds, status: "IN_PROGRESS", startedAt: now, completedAt: null };
    await this.deps.interviewRepository.addMock(mock);
    return { mock, questions: picked };
  }

  async completeMock(userId: string, prepId: string, mockId: string): Promise<MockInterview & { answered: number }> {
    await this.owned(userId, prepId);
    const mock = await this.deps.interviewRepository.findMock(mockId);
    if (!mock || mock.prepId !== prepId || mock.userId !== userId) throw new NotFoundError("Mock interview not found");
    if (mock.status !== "IN_PROGRESS") throw new ValidationError("This mock interview has already ended");
    const answered = new Set((await this.deps.interviewRepository.listAttempts(prepId)).filter((a) => a.mockId === mockId).map((a) => a.questionId)).size;
    if (answered === 0) throw new ValidationError("Answer at least one question before finishing");
    const done: MockInterview = { ...mock, status: "COMPLETED", completedAt: this.deps.clock().toISOString() };
    await this.deps.interviewRepository.updateMock(done);
    await this.audit("INTERVIEW_MOCK_COMPLETED", userId, { prepId, mockId, answered, questions: mock.questionIds.length });
    return { ...done, answered };
  }
}

function parseConfidence(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) throw new ValidationError("confidence must be a whole number from 1 to 5");
  return value;
}
