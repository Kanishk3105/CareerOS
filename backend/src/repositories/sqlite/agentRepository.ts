import Database from "better-sqlite3";
import { AgentApproval, AgentKey, AgentRun, ApprovalStatus } from "../../domain/agents/types";

export interface AgentRepository {
  insertRun(run: AgentRun): Promise<void>;
  finishRun(run: AgentRun): Promise<void>;
  latestRuns(userId: string): Promise<Map<AgentKey, AgentRun>>;
  listRuns(userId: string, limit: number): Promise<AgentRun[]>;
  insertApprovals(approvals: AgentApproval[]): Promise<void>;
  findApproval(id: string): Promise<AgentApproval | null>;
  listApprovals(userId: string, status: ApprovalStatus | null): Promise<AgentApproval[]>;
  /** Subject keys that already have a pending or decided proposal of this kind (never re-proposed). */
  proposedSubjects(userId: string, kind: string): Promise<Set<string>>;
  /** Guarded on PENDING; returns false if it was already decided. */
  decide(approval: AgentApproval): Promise<boolean>;
}

interface RunRow {
  id: string;
  user_id: string;
  agent: string;
  trigger: string;
  status: string;
  started_at: string;
  finished_at: string | null;
  summary: string | null;
  details: string;
  error: string | null;
}

interface ApprovalRow {
  id: string;
  user_id: string;
  run_id: string;
  agent: string;
  kind: string;
  subject_key: string;
  title: string;
  why: string;
  what: string;
  needs: string;
  payload: string;
  status: string;
  result: string | null;
  created_at: string;
  decided_at: string | null;
}

const toRun = (r: RunRow): AgentRun => ({
  id: r.id,
  userId: r.user_id,
  agent: r.agent as AgentKey,
  trigger: r.trigger as AgentRun["trigger"],
  status: r.status as AgentRun["status"],
  startedAt: r.started_at,
  finishedAt: r.finished_at,
  summary: r.summary,
  details: JSON.parse(r.details),
  error: r.error,
});

const toApproval = (r: ApprovalRow): AgentApproval => ({
  id: r.id,
  userId: r.user_id,
  runId: r.run_id,
  agent: r.agent as AgentKey,
  kind: r.kind as AgentApproval["kind"],
  subjectKey: r.subject_key,
  title: r.title,
  why: JSON.parse(r.why),
  what: JSON.parse(r.what),
  needs: JSON.parse(r.needs),
  payload: JSON.parse(r.payload),
  status: r.status as ApprovalStatus,
  result: r.result ? JSON.parse(r.result) : null,
  createdAt: r.created_at,
  decidedAt: r.decided_at,
});

export class SqliteAgentRepository implements AgentRepository {
  constructor(private readonly db: Database.Database) {}

  async insertRun(run: AgentRun): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO agent_runs (id, user_id, agent, trigger, status, started_at, finished_at, summary, details, error)
         VALUES (@id, @userId, @agent, @trigger, @status, @startedAt, @finishedAt, @summary, @details, @error)`
      )
      .run({ ...run, details: JSON.stringify(run.details) });
  }

  async finishRun(run: AgentRun): Promise<void> {
    this.db
      .prepare("UPDATE agent_runs SET status = @status, finished_at = @finishedAt, summary = @summary, details = @details, error = @error WHERE id = @id")
      .run({ id: run.id, status: run.status, finishedAt: run.finishedAt, summary: run.summary, details: JSON.stringify(run.details), error: run.error });
  }

  async latestRuns(userId: string): Promise<Map<AgentKey, AgentRun>> {
    const rows = this.db
      .prepare(
        `SELECT r.* FROM agent_runs r
         JOIN (SELECT agent, MAX(started_at) AS latest FROM agent_runs WHERE user_id = ? GROUP BY agent) l
           ON l.agent = r.agent AND l.latest = r.started_at
         WHERE r.user_id = ?`
      )
      .all(userId, userId) as RunRow[];
    return new Map(rows.map((r) => [r.agent as AgentKey, toRun(r)]));
  }

  async listRuns(userId: string, limit: number): Promise<AgentRun[]> {
    return (this.db.prepare("SELECT * FROM agent_runs WHERE user_id = ? ORDER BY started_at DESC, id DESC LIMIT ?").all(userId, limit) as RunRow[]).map(toRun);
  }

  async insertApprovals(approvals: AgentApproval[]): Promise<void> {
    const stmt = this.db.prepare(
      `INSERT INTO agent_approvals (id, user_id, run_id, agent, kind, subject_key, title, why, what, needs, payload, status, result, created_at, decided_at)
       VALUES (@id, @userId, @runId, @agent, @kind, @subjectKey, @title, @why, @what, @needs, @payload, @status, NULL, @createdAt, NULL)`
    );
    this.db.transaction(() => {
      for (const a of approvals) {
        stmt.run({ ...a, why: JSON.stringify(a.why), what: JSON.stringify(a.what), needs: JSON.stringify(a.needs), payload: JSON.stringify(a.payload) });
      }
    })();
  }

  async findApproval(id: string): Promise<AgentApproval | null> {
    const row = this.db.prepare("SELECT * FROM agent_approvals WHERE id = ?").get(id) as ApprovalRow | undefined;
    return row ? toApproval(row) : null;
  }

  async listApprovals(userId: string, status: ApprovalStatus | null): Promise<AgentApproval[]> {
    const rows = status
      ? (this.db.prepare("SELECT * FROM agent_approvals WHERE user_id = ? AND status = ? ORDER BY created_at DESC").all(userId, status) as ApprovalRow[])
      : (this.db.prepare("SELECT * FROM agent_approvals WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").all(userId) as ApprovalRow[]);
    return rows.map(toApproval);
  }

  async proposedSubjects(userId: string, kind: string): Promise<Set<string>> {
    const rows = this.db.prepare("SELECT subject_key FROM agent_approvals WHERE user_id = ? AND kind = ?").all(userId, kind) as Array<{ subject_key: string }>;
    return new Set(rows.map((r) => r.subject_key));
  }

  async decide(approval: AgentApproval): Promise<boolean> {
    return (
      this.db
        .prepare("UPDATE agent_approvals SET status = ?, result = ?, decided_at = ? WHERE id = ? AND status = 'PENDING'")
        .run(approval.status, approval.result ? JSON.stringify(approval.result) : null, approval.decidedAt, approval.id).changes === 1
    );
  }
}
