import { Link } from "react-router";
import type { ApplicationAnalytics, ApplicationStatus } from "../../types/api";
import { STATUS_COLOR, STATUS_LABEL } from "../../utils/format";

/** The pipeline, left to right. Each stage is a filter; counts come from the analytics endpoint. */
const STAGES: ApplicationStatus[] = ["PLANNED", "DRAFT", "APPLIED", "SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN"];

export function PipelineStages({
  analytics,
  selected,
  onToggle,
  awaitingApproval,
}: {
  analytics: ApplicationAnalytics;
  selected: string[];
  onToggle: (status: string) => void;
  awaitingApproval: number;
}) {
  const max = Math.max(1, ...STAGES.map((s) => analytics.byStatus[s] ?? 0));
  return (
    <div className="pipeline" role="group" aria-label="Pipeline stages — select to filter">
      {awaitingApproval > 0 && (
        <Link to="/app/agent" viewTransition className="pipeline__stage pipeline__stage--approval">
          <span className="pipeline__count num">{awaitingApproval}</span>
          <span className="pipeline__label">Awaiting approval</span>
          <span className="pipeline__bar" aria-hidden="true">
            <span style={{ width: "100%" }} />
          </span>
        </Link>
      )}
      {STAGES.map((s) => {
        const n = analytics.byStatus[s] ?? 0;
        const on = selected.includes(s);
        return (
          <button
            key={s}
            type="button"
            className={`pipeline__stage ${on ? "is-on" : ""} ${n === 0 ? "is-empty" : ""}`}
            aria-pressed={on}
            onClick={() => onToggle(s)}
          >
            <span className="pipeline__count num">{n}</span>
            <span className="pipeline__label">{STATUS_LABEL[s]}</span>
            <span className="pipeline__bar" aria-hidden="true">
              <span style={{ width: `${(n / max) * 100}%`, background: STATUS_COLOR[s] }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
