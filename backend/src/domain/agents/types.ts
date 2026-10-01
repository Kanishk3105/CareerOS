/**
 * CareerOS agents: deterministic workers that act on the user's real data.
 * Every run is recorded with its real outcome; nothing is simulated. Work
 * that only reads and computes (parsing, matching, analysis) runs without
 * asking. Anything that changes the user's pipeline is proposed as an
 * approval and only happens when the user approves it; submitting an
 * application always goes through Easy Apply's final review.
 */

export type AgentKey = "JOB_DISCOVERY" | "MATCHING" | "APPLICATION" | "PROFILE" | "RESUME" | "SKILL_GAP" | "CAREER_STRATEGY";

export type AgentRunStatus = "RUNNING" | "COMPLETED" | "FAILED" | "NEEDS_APPROVAL";

/** What the agent list shows: READY until the agent has run. */
export type AgentState = "READY" | AgentRunStatus;

export type AgentTrigger = "USER" | "AUTO" | "EVENT";

export interface AgentRun {
  id: string;
  userId: string;
  agent: AgentKey;
  trigger: AgentTrigger;
  status: AgentRunStatus;
  startedAt: string;
  finishedAt: string | null;
  summary: string | null;
  /** Structured findings: ids, counts and names only. */
  details: Record<string, unknown>;
  error: string | null;
}

export type ApprovalKind = "SAVE_ROLE";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface AgentApproval {
  id: string;
  userId: string;
  runId: string;
  agent: AgentKey;
  kind: ApprovalKind;
  /** Identifies the thing proposed (e.g. a job id) so the same proposal isn't repeated. */
  subjectKey: string;
  title: string;
  /** Why the agent proposes this — facts, not persuasion. */
  why: string[];
  /** Exactly what approving will do. */
  what: string[];
  /** Information still needed before the next step (e.g. unanswered application questions). */
  needs: string[];
  payload: Record<string, unknown>;
  status: ApprovalStatus;
  result: Record<string, unknown> | null;
  createdAt: string;
  decidedAt: string | null;
}
