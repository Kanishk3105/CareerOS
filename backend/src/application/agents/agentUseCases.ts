import { AgentApproval, AgentKey, AgentRun, AgentState, AgentTrigger } from "../../domain/agents/types";
import { ConflictError, NotFoundError, ValidationError } from "../../common/errors";
import { AgentRepository } from "../../repositories/sqlite/agentRepository";
import { writeAudit } from "../auth/audit";
import { activeJobs, CareerContext, CareerContextDeps, loadCareerContext, readinessOf, recommendationsFor } from "../career/careerContext";
import { PrepareEasyApplyUseCase } from "../apply/easyApplyUseCases";
import { CreateApplicationUseCase } from "../applications/createApplicationUseCase";

export interface AgentDeps extends CareerContextDeps {
  agentRepository: AgentRepository;
}

interface AgentDefinition {
  key: AgentKey;
  name: string;
  purpose: string;
  /** What it may do without asking. */
  autonomous: string[];
  /** What it only ever proposes. */
  needsApproval: string[];
  /** Why it can't run yet, or null when it can. */
  waitingFor: (ctx: CareerContext) => string | null;
}

const needsProfile = (ctx: CareerContext) => (ctx.careerProfile ? null : "Your profile — create it or upload a resume.");

export const AGENTS: AgentDefinition[] = [
  {
    key: "RESUME",
    name: "Resume agent",
    purpose: "Reads your resumes and reports what it could extract and what still needs your review.",
    autonomous: ["Read uploaded resumes", "Extract skills, roles, education and links"],
    needsApproval: ["Writing anything to your profile (you review first)"],
    waitingFor: (ctx) => (ctx.resumes.length ? null : "A resume — upload one on your profile."),
  },
  {
    key: "PROFILE",
    name: "Profile agent",
    purpose: "Checks how well CareerOS understands your career and what's missing for applications.",
    autonomous: ["Analyse profile and application readiness"],
    needsApproval: [],
    waitingFor: () => null,
  },
  {
    key: "JOB_DISCOVERY",
    name: "Job discovery agent",
    purpose: "Watches the job catalog and reports postings added since its last run. External job boards aren't connected yet.",
    autonomous: ["Scan the CareerOS job catalog"],
    needsApproval: [],
    waitingFor: () => null,
  },
  {
    key: "MATCHING",
    name: "Matching agent",
    purpose: "Scores every active posting against your profile with the deterministic matcher.",
    autonomous: ["Score roles", "Rank recommendations"],
    needsApproval: [],
    waitingFor: needsProfile,
  },
  {
    key: "SKILL_GAP",
    name: "Skill gap agent",
    purpose: "Finds the required skills you're missing most often in roles you otherwise fit.",
    autonomous: ["Analyse skill gaps"],
    needsApproval: [],
    waitingFor: needsProfile,
  },
  {
    key: "CAREER_STRATEGY",
    name: "Career strategy agent",
    purpose: "Identifies the role family your profile aligns with best, with the evidence.",
    autonomous: ["Analyse career direction"],
    needsApproval: [],
    waitingFor: needsProfile,
  },
  {
    key: "APPLICATION",
    name: "Application agent",
    purpose: "Prepares applications for your best-aligned roles and proposes adding them to your pipeline.",
    autonomous: ["Prepare application packages (read-only)"],
    needsApproval: ["Adding roles to your pipeline", "Submitting any application — always your final review in Easy Apply"],
    waitingFor: (ctx) => needsProfile(ctx) ?? (ctx.resumes.length ? null : "A resume — applications attach it."),
  },
];

const BY_KEY = new Map(AGENTS.map((a) => [a.key, a]));
const AUTO_REFRESH_AFTER_MS = 30 * 60_000;

export interface AgentView {
  key: AgentKey;
  name: string;
  purpose: string;
  autonomous: string[];
  needsApproval: string[];
  state: AgentState;
  waitingFor: string | null;
  lastRun: AgentRun | null;
  pendingApprovals: number;
}

type RunResult = { summary: string; details: Record<string, unknown>; approvals?: Array<Omit<AgentApproval, "id" | "userId" | "runId" | "agent" | "status" | "result" | "createdAt" | "decidedAt">> };

export class AgentService {
  constructor(
    private readonly deps: AgentDeps,
    private readonly prepareEasyApply: PrepareEasyApplyUseCase,
    private readonly createApplication: CreateApplicationUseCase
  ) {}

  async list(userId: string): Promise<AgentView[]> {
    const [ctx, latest, pending] = await Promise.all([
      loadCareerContext(this.deps, userId),
      this.deps.agentRepository.latestRuns(userId),
      this.deps.agentRepository.listApprovals(userId, "PENDING"),
    ]);
    return AGENTS.map((def) => {
      const lastRun = latest.get(def.key) ?? null;
      const pendingApprovals = pending.filter((p) => p.agent === def.key).length;
      let state: AgentState = lastRun?.status ?? "READY";
      if (pendingApprovals > 0) state = "NEEDS_APPROVAL";
      else if (state === "NEEDS_APPROVAL") state = "COMPLETED";
      return { key: def.key, name: def.name, purpose: def.purpose, autonomous: def.autonomous, needsApproval: def.needsApproval, state, waitingFor: def.waitingFor(ctx), lastRun, pendingApprovals };
    });
  }

  async run(userId: string, key: string, trigger: AgentTrigger = "USER"): Promise<AgentRun> {
    const def = BY_KEY.get(key as AgentKey);
    if (!def) throw new NotFoundError("Agent not found");
    const ctx = await loadCareerContext(this.deps, userId);
    const waiting = def.waitingFor(ctx);
    if (waiting) throw new ValidationError(`${def.name} is waiting for: ${waiting}`);

    // Read the previous run before recording this one, so the agent compares against its last real result.
    const previous = (await this.deps.agentRepository.latestRuns(userId)).get(def.key) ?? null;
    const run: AgentRun = {
      id: this.deps.idGenerator(),
      userId,
      agent: def.key,
      trigger,
      status: "RUNNING",
      startedAt: this.deps.clock().toISOString(),
      finishedAt: null,
      summary: null,
      details: {},
      error: null,
    };
    await this.deps.agentRepository.insertRun(run);
    try {
      const result = await this.execute(def.key, userId, ctx, previous);
      const now = this.deps.clock().toISOString();
      const approvals: AgentApproval[] = (result.approvals ?? []).map((a) => ({
        ...a,
        id: this.deps.idGenerator(),
        userId,
        runId: run.id,
        agent: def.key,
        status: "PENDING",
        result: null,
        createdAt: now,
        decidedAt: null,
      }));
      if (approvals.length) await this.deps.agentRepository.insertApprovals(approvals);
      Object.assign(run, { status: approvals.length ? "NEEDS_APPROVAL" : "COMPLETED", finishedAt: now, summary: result.summary, details: result.details });
    } catch (err) {
      // Record the real failure; the message is ours (never a stack trace).
      Object.assign(run, { status: "FAILED", finishedAt: this.deps.clock().toISOString(), error: err instanceof Error ? err.message.slice(0, 300) : "The agent stopped unexpectedly." });
    }
    await this.deps.agentRepository.finishRun(run);
    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AGENT_RUN",
      userId,
      outcome: run.status === "FAILED" ? "failure" : "success",
      metadata: { agent: def.key, runId: run.id, status: run.status, trigger },
    });
    return run;
  }

  /** Runs every agent that can run and hasn't in the last 30 minutes. All of them only read and compute. */
  async refresh(userId: string): Promise<AgentRun[]> {
    const [ctx, latest] = await Promise.all([loadCareerContext(this.deps, userId), this.deps.agentRepository.latestRuns(userId)]);
    const now = this.deps.clock().getTime();
    const runs: AgentRun[] = [];
    for (const def of AGENTS) {
      if (def.waitingFor(ctx)) continue;
      const last = latest.get(def.key);
      if (last && now - Date.parse(last.startedAt) < AUTO_REFRESH_AFTER_MS) continue;
      runs.push(await this.run(userId, def.key, "AUTO"));
    }
    return runs;
  }

  private async execute(key: AgentKey, userId: string, ctx: CareerContext, previous: AgentRun | null): Promise<RunResult> {
    switch (key) {
      case "RESUME": {
        const primary = ctx.resumes.find((r) => r.isPrimary) ?? ctx.resumes[0]!;
        const x = primary.extraction;
        const pending = ctx.resumes.filter((r) => r.reviewStatus === "PENDING" && r.extractionStatus === "EXTRACTED").length;
        if (primary.extractionStatus !== "EXTRACTED" || !x) {
          return { summary: `“${primary.label}” has no readable text — it may be a scanned image. Upload a text-based PDF or .docx.`, details: { resumeId: primary.id, extractionStatus: primary.extractionStatus } };
        }
        const counts = { skills: x.skills.length, roles: x.experience.length, education: x.education.length, projects: x.projects.length };
        return {
          summary: `Read “${primary.label}”: ${counts.skills} skills, ${counts.roles} roles, ${counts.education} education entries.${pending ? ` ${pending} resume${pending === 1 ? "" : "s"} waiting for your review.` : ""}`,
          details: { resumeId: primary.id, ...counts, pendingReview: pending, warnings: x.warnings },
        };
      }
      case "PROFILE": {
        const r = readinessOf(ctx);
        const missing = [...r.profile.checks, ...r.application.checks].filter((c) => !c.met).map((c) => c.label);
        return {
          summary: `Profile ${r.profile.met}/${r.profile.total} · applications ${r.application.met}/${r.application.total}.${missing[0] ? ` Most useful next: ${missing[0].toLowerCase()}.` : " Nothing missing."}`,
          details: { profile: { met: r.profile.met, total: r.profile.total }, application: { met: r.application.met, total: r.application.total }, missing },
        };
      }
      case "JOB_DISCOVERY": {
        const jobs = await activeJobs(this.deps);
        const seenUntil = previous?.status === "COMPLETED" && typeof previous.details.newestSeen === "string" ? previous.details.newestSeen : null;
        const fresh = seenUntil ? jobs.filter((j) => j.updatedAt > seenUntil) : jobs;
        const newestSeen = jobs.reduce((max, j) => (j.updatedAt > max ? j.updatedAt : max), seenUntil ?? "");
        return {
          summary: seenUntil
            ? fresh.length
              ? `${fresh.length} new or updated posting${fresh.length === 1 ? "" : "s"} since the last scan (${jobs.length} active).`
              : `No new postings since the last scan (${jobs.length} active).`
            : `Scanned the catalog: ${jobs.length} active postings.`,
          details: { active: jobs.length, newJobIds: fresh.slice(0, 20).map((j) => j.id), newestSeen, source: "CareerOS catalog" },
        };
      }
      case "MATCHING":
      case "SKILL_GAP":
      case "CAREER_STRATEGY":
      case "APPLICATION": {
        const [jobs, applications] = await Promise.all([activeJobs(this.deps), this.deps.jobApplicationRepository.listAllForUser(userId)]);
        const recs = recommendationsFor(ctx, jobs, applications)!;
        const items = (k: string) => recs.sections.find((s) => s.key === k)?.items ?? [];
        if (key === "MATCHING") {
          return {
            summary: `Scored ${recs.basis.jobsConsidered} roles: ${items("HIGH_ALIGNMENT").length} high alignment, ${items("GOOD_FIT").length} good fit, ${items("STRETCH").length} stretch.`,
            details: { scored: recs.basis.jobsConsidered, top: recs.top.map((t) => ({ jobId: t.job.id, title: t.job.title, company: t.job.company, score: t.score })) },
          };
        }
        if (key === "SKILL_GAP") {
          const gap = recs.skillGaps[0];
          return {
            summary: gap ? `${gap.skill} is the required skill you're missing most — in ${gap.roles} role${gap.roles === 1 ? "" : "s"} you otherwise fit.` : "No recurring skill gaps in the roles you fit.",
            details: { gaps: recs.skillGaps },
          };
        }
        if (key === "CAREER_STRATEGY") {
          const d = recs.direction;
          return {
            summary: d ? `Strongest direction: ${d.role} — ${d.alignedRoles} of ${d.totalAligned} aligned roles, averaging ${d.averageScore}.` : "No role family stands out yet — add skills or target roles to sharpen it.",
            details: { direction: d },
          };
        }
        // APPLICATION: propose saving the best-aligned roles not already in the pipeline or proposed before.
        const proposed = await this.deps.agentRepository.proposedSubjects(userId, "SAVE_ROLE");
        const candidates = items("HIGH_ALIGNMENT").filter((i) => !proposed.has(i.job.id)).slice(0, 3);
        const approvals: RunResult["approvals"] = [];
        for (const c of candidates) {
          const prep = await this.prepareEasyApply.execute(userId, c.job.id);
          const toAnswer = prep.questions.filter((q) => q.status === "MISSING");
          const toConfirm = prep.questions.filter((q) => q.status === "CONFIRM").length;
          approvals.push({
            kind: "SAVE_ROLE",
            subjectKey: c.job.id,
            title: `Save ${c.job.title} at ${c.job.company}`,
            why: [`${c.score} match`, ...c.reasons],
            what: [`Adds this role to your pipeline as Saved.`, `Nothing is sent to ${c.job.company}. Applying stays your decision in Easy Apply.`],
            needs: [
              ...toAnswer.map((q) => `Answer: ${q.label}`),
              ...(toConfirm ? [`Confirm ${toConfirm} sensitive answer${toConfirm === 1 ? "" : "s"} at final review`] : []),
              ...prep.readiness.blockers,
            ],
            payload: { jobId: c.job.id, score: c.score },
          });
        }
        return {
          summary: approvals.length
            ? `Prepared ${approvals.length} role${approvals.length === 1 ? "" : "s"} for your pipeline — waiting for your approval.`
            : "No new high-alignment roles to propose.",
          details: { proposed: approvals.map((a) => a.subjectKey) },
          approvals,
        };
      }
    }
  }

  async listApprovals(userId: string, status: unknown) {
    const s = status === undefined || status === "" ? "PENDING" : status;
    if (s !== "PENDING" && s !== "APPROVED" && s !== "REJECTED" && s !== "ALL") throw new ValidationError("status must be PENDING, APPROVED, REJECTED or ALL");
    return this.deps.agentRepository.listApprovals(userId, s === "ALL" ? null : s);
  }

  async decide(userId: string, approvalId: string, decision: "APPROVE" | "REJECT"): Promise<AgentApproval> {
    const approval = await this.deps.agentRepository.findApproval(approvalId);
    if (!approval || approval.userId !== userId) throw new NotFoundError("Approval not found");
    if (approval.status !== "PENDING") throw new ConflictError("This proposal was already decided", { status: approval.status });

    let result: Record<string, unknown> = {};
    if (decision === "APPROVE" && approval.kind === "SAVE_ROLE") {
      try {
        const app = await this.createApplication.execute(userId, { jobPostingId: approval.payload.jobId });
        result = { applicationId: app.id, created: true };
      } catch (err) {
        if (err instanceof ConflictError && typeof err.details?.existingApplicationId === "string") {
          result = { applicationId: err.details.existingApplicationId, created: false };
        } else throw err;
      }
    }
    const decided: AgentApproval = { ...approval, status: decision === "APPROVE" ? "APPROVED" : "REJECTED", result, decidedAt: this.deps.clock().toISOString() };
    if (!(await this.deps.agentRepository.decide(decided))) throw new ConflictError("This proposal was already decided");
    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: decision === "APPROVE" ? "AGENT_PROPOSAL_APPROVED" : "AGENT_PROPOSAL_REJECTED",
      userId,
      outcome: "success",
      metadata: { approvalId, agent: approval.agent, kind: approval.kind, ...result },
    });
    return decided;
  }

  async runs(userId: string, limit: unknown): Promise<AgentRun[]> {
    const n = limit === undefined ? 30 : Number(limit);
    if (!Number.isInteger(n) || n < 1 || n > 100) throw new ValidationError("limit must be an integer between 1 and 100");
    return this.deps.agentRepository.listRuns(userId, n);
  }
}
