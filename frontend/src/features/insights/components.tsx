import { Link } from "react-router";
import { OrbitMark } from "../../components/ui/primitives";
import { MATCH_COLOR } from "../../components/three/universeLayout";
import type { Agent, AgentState, NextAction, Readiness, RecommendedJob } from "../../types/api";
import { relativeTime, STATUS_LABEL } from "../../utils/format";
import "./insights.css";

/**
 * Readiness as what it is: a row of named checks, lit when met. The
 * number is the count of checks, never a percentage we can't justify.
 */
export function ReadinessMeter({ readiness, label, compact = false }: { readiness: Readiness; label: string; compact?: boolean }) {
  return (
    <div className={`readiness ${compact ? "readiness--compact" : ""}`}>
      <div className="readiness__head">
        <p className="label">{label}</p>
        <p className="readiness__count num">
          <span className={readiness.met === readiness.total ? "signal" : undefined}>{readiness.met}</span>
          <span className="muted">/{readiness.total}</span>
        </p>
      </div>
      <ol className="readiness__segments" aria-label={`${label}: ${readiness.met} of ${readiness.total} checks met`}>
        {readiness.checks.map((c) => (
          <li key={c.key} className={c.met ? "is-met" : ""} title={c.label}>
            <span className="visually-hidden">
              {c.label}: {c.met ? "done" : "missing"}
            </span>
          </li>
        ))}
      </ol>
      {!compact && (
        <ul className="readiness__checks">
          {readiness.checks.map((c) => (
            <li key={c.key} className={c.met ? "is-met" : ""}>
              <span className="readiness__mark" aria-hidden="true">
                {c.met ? "✓" : "○"}
              </span>
              <span className="readiness__text">
                <span className="readiness__label">{c.label}</span>
                <span className="readiness__why">{c.met ? c.detail ?? "Done" : c.why}</span>
              </span>
              {!c.met && (
                <Link to={c.fixPath} className="label label--paper readiness__fix" viewTransition>
                  Add →
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const KIND_TONE: Record<string, "flare" | "signal" | "paper"> = {
  DEADLINE_OVERDUE: "flare",
  OFFER_DECISION: "signal",
  DEADLINE_SOON: "signal",
  INTERVIEW_PREP: "signal",
};

/** The first action is the hero: the single most useful thing to do now. */
export function NextActionHero({ action }: { action: NextAction }) {
  const tone = KIND_TONE[action.kind] ?? "paper";
  return (
    <Link to={action.href} viewTransition className={`next-hero next-hero--${tone}`} data-cursor-label={action.cta} data-spotlight>
      <span className="label">Next best action</span>
      <span className="next-hero__title display">{action.title}</span>
      <span className="next-hero__reason">{action.reason}</span>
      <span className="next-hero__cta label label--paper">
        {action.cta} <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

export function NextActionList({ actions, start = 1 }: { actions: NextAction[]; start?: number }) {
  return (
    <ol className="next-list">
      {actions.map((a, i) => (
        <li key={a.id}>
          <Link to={a.href} viewTransition className={`next-list__item next-list__item--${KIND_TONE[a.kind] ?? "paper"}`} data-cursor-label={a.cta}>
            <span className="num next-list__index" aria-hidden="true">
              {String(start + i).padStart(2, "0")}
            </span>
            <span className="next-list__body">
              <span className="next-list__title">{a.title}</span>
              <span className="next-list__reason">{a.reason}</span>
            </span>
            <span className="label next-list__cta">{a.cta} →</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function ScoreRing({ score, recommendation, size = 64 }: { score: number; recommendation: RecommendedJob["recommendation"]; size?: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <span className="score-ring" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 60 60">
        <circle cx="30" cy="30" r={r} className="score-ring__track" />
        <circle cx="30" cy="30" r={r} className="score-ring__value" stroke={MATCH_COLOR[recommendation]} strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="score-ring__num num">{score}</span>
    </span>
  );
}

/** One recommended role: the score, why it fits, what's missing, and the next step. */
export function RecommendationCard({ item, index, featured = false }: { item: RecommendedJob; index?: number; featured?: boolean }) {
  const { job } = item;
  const applied = item.application && !["PLANNED", "DRAFT"].includes(item.application.status);
  return (
    <article className={`rec-card ${featured ? "rec-card--featured" : ""}`} aria-labelledby={`rec-${job.id}`} data-spotlight>
      <header className="rec-card__head">
        <ScoreRing score={item.score} recommendation={item.recommendation} size={featured ? 76 : 60} />
        <div className="rec-card__title">
          <p className="label">
            {index !== undefined && <span className="num">{String(index).padStart(2, "0")} · </span>}
            {job.company}
          </p>
          <h3 id={`rec-${job.id}`} className="rec-card__role">
            <Link to={`/app/jobs/${job.id}`} viewTransition data-cursor-label="Open">
              {job.title}
            </Link>
          </h3>
          <p className="label">
            {job.location}
            {job.workArrangement === "REMOTE" || job.location.toLowerCase() === "remote" ? "" : ` · ${job.employmentType}`}
            <span className="visually-hidden"> · match score {item.score} out of 100</span>
          </p>
        </div>
      </header>
      {item.reasons.length > 0 && (
        <ul className="rec-card__reasons" aria-label="Why it fits">
          {item.reasons.slice(0, featured ? 4 : 2).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {item.gaps.length > 0 && (
        <ul className="rec-card__gaps" aria-label="What's missing">
          {item.gaps.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      )}
      <footer className="rec-card__foot">
        {item.application ? (
          <Link to={`/app/applications/${item.application.id}`} viewTransition className="label label--paper">
            {applied ? `${STATUS_LABEL[item.application.status]} · open application →` : `Saved · open →`}
          </Link>
        ) : null}
        {!applied && (
          <Link to={`/app/jobs/${job.id}/apply`} viewTransition className="btn btn--signal btn--s" data-cursor-label="Apply">
            <span>Easy Apply</span>
          </Link>
        )}
      </footer>
    </article>
  );
}

export const AGENT_STATE_LABEL: Record<AgentState, string> = {
  READY: "Ready",
  RUNNING: "Running",
  COMPLETED: "Completed",
  FAILED: "Failed",
  NEEDS_APPROVAL: "Needs approval",
};

export function AgentStateBadge({ state }: { state: AgentState }) {
  return (
    <span className={`agent-state agent-state--${state.toLowerCase()}`}>
      <span className="agent-state__dot" aria-hidden="true" />
      {AGENT_STATE_LABEL[state]}
    </span>
  );
}

/** Compact "what CareerOS is doing" strip: each agent's real state and last result. */
export function AgentStrip({ agents }: { agents: Agent[] }) {
  return (
    <ul className="agent-strip">
      {agents.map((a) => (
        <li key={a.key} className={`agent-strip__item agent-strip__item--${a.state.toLowerCase()}`}>
          <div className="agent-strip__top">
            <span className="agent-strip__name">{a.name.replace(/ agent$/i, "")}</span>
            <AgentStateBadge state={a.state} />
          </div>
          <p className="agent-strip__summary">
            {a.state === "FAILED" ? a.lastRun?.error : a.lastRun?.summary ?? (a.waitingFor ? `Waiting for ${a.waitingFor.charAt(0).toLowerCase()}${a.waitingFor.slice(1)}` : "Hasn't run yet.")}
          </p>
          {a.lastRun && (
            <p className="label">
              {a.lastRun.trigger === "AUTO" ? "Ran automatically" : "Run by you"} · {relativeTime(a.lastRun.startedAt)}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function QuietNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="quiet-note">
      <OrbitMark size={14} />
      <span>{children}</span>
    </p>
  );
}
