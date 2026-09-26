import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ButtonLink, EmptyState, ErrorState, Readout, SectionRule, Skeleton, Button } from "../../components/ui/primitives";
import { PipelineOrbit } from "../../components/three/PipelineOrbit";
import { userMessage } from "../../services/api/errors";
import { DEADLINE_LABEL, formatDateTime, percent, relativeTime, pad2 } from "../../utils/format";
import { useApplicationAnalytics, useApplications } from "../applications/api";
import { NewApplicationDialog } from "../applications/NewApplicationDialog";
import { useDashboard } from "./api";
import { SplitHeadline } from "../../components/experience/motion";
import { useMatches } from "../jobs/api";
import { MatchBadge } from "../jobs/JobsPage";
import { useActivity } from "../agent/api";
import { describeActivity, HIDDEN_EVENTS } from "../agent/describe";
import "./dashboard.css";

function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  const dashboard = useDashboard();
  const analytics = useApplicationAnalytics();
  const orbitApps = useApplications({ pageSize: 100, sort: "lastActivityAt" });
  const [creating, setCreating] = useState(false);
  const matches = useMatches(5);
  const activity = useActivity(20);
  const recent = (activity.data ?? []).filter((e) => !HIDDEN_EVENTS.has(e.eventType)).slice(0, 5);
  // Interview stages are tracked on applications today (the dedicated Interview module is not built yet).
  const interviewing = (orbitApps.data?.data ?? []).filter((a) => a.status === "INTERVIEWING");

  const overdueIds = useMemo(
    () => new Set((dashboard.data?.applications.data.upcomingDeadlines ?? []).filter((d) => d.state === "OVERDUE").map((d) => d.applicationId)),
    [dashboard.data]
  );

  const d = dashboard.data;
  const name = d?.profile.data?.displayName;
  const summary = d?.applications.data;

  return (
    <div className="dash">
      <header className="dash__head">
        <p className="label">
          Control center {d && <>· updated {formatDateTime(d.generatedAt)}</>}
        </p>
        <SplitHeadline text={`${greeting()}${name ? `, ${name}.` : "."}`} className="display display-l dash__title" />
        {dashboard.isPending ? (
          <Skeleton lines={1} height={64} />
        ) : dashboard.isError ? (
          <ErrorState message={userMessage(dashboard.error)} onRetry={() => dashboard.refetch()} />
        ) : (
          summary && (
            <dl className="readouts dash__readouts">
              <Readout label="Applications" value={summary.total} />
              <Readout label="Active" value={summary.active} />
              <Readout label="Awaiting reply" value={summary.awaitingResponse} />
              <Readout label="Interviewing" value={summary.interviewing} tone={summary.interviewing > 0 ? "signal" : undefined} />
              <Readout label="Response rate" value={analytics.data ? percent(analytics.data.rates.response) : "—"} />
              <Readout label="Overdue" value={summary.overdueDeadlines} tone={summary.overdueDeadlines > 0 ? "flare" : "muted"} />
            </dl>
          )
        )}
      </header>

      <section aria-labelledby="pipeline-heading" className="dash__section">
        <SectionRule id="pipeline-heading" label="Pipeline" meta={orbitApps.data ? `${orbitApps.data.meta.total} tracked` : undefined} />
        {orbitApps.isPending ? (
          <Skeleton height={420} />
        ) : orbitApps.isError ? (
          <ErrorState message={userMessage(orbitApps.error)} onRetry={() => orbitApps.refetch()} />
        ) : orbitApps.data.data.length === 0 ? (
          <EmptyState
            title="Your orbit is empty."
            body="Track an application and it appears here, placed on the ring for its stage. The closer to the centre, the closer to an offer."
            action={
              <Button variant="signal" onClick={() => setCreating(true)}>
                Track an application
              </Button>
            }
          />
        ) : (
          <PipelineOrbit applications={orbitApps.data.data} overdueIds={overdueIds} />
        )}
      </section>

      <div className="dash__cols">
        <section aria-labelledby="actions-heading" className="dash__section">
          <SectionRule id="actions-heading" label="Next actions" meta={d ? pad2(d.actions.length) : undefined} />
          {dashboard.isPending ? (
            <Skeleton lines={3} />
          ) : d && d.actions.length === 0 ? (
            <p className="muted dash__quiet">Nothing needs your attention right now.</p>
          ) : (
            <ol className="dash__actions">
              {d?.actions.map((a, i) => (
                <li key={`${a.category}-${i}`} className={`dash__action dash__action--${a.priority.toLowerCase()}`}>
                  <span className="num dash__action-index" aria-hidden="true">
                    {pad2(i + 1)}
                  </span>
                  <span className="dash__action-msg">{a.message}</span>
                  <span className="label">{a.priority === "HIGH" ? "Now" : a.priority === "MEDIUM" ? "Soon" : "Later"}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="deadlines-heading" className="dash__section">
          <SectionRule id="deadlines-heading" label="Deadlines" meta={summary ? `${summary.deadlinesDueSoon} due in 3 days` : undefined} />
          {dashboard.isPending ? (
            <Skeleton lines={3} />
          ) : !summary || summary.upcomingDeadlines.length === 0 ? (
            <p className="muted dash__quiet">No open deadlines. Add them from any application.</p>
          ) : (
            <ul className="dash__deadlines">
              {summary.upcomingDeadlines.map((dl) => (
                <li key={dl.deadlineId}>
                  <Link to={`/app/applications/${dl.applicationId}`} viewTransition className="dash__deadline">
                    <span className={`label ${dl.state === "OVERDUE" ? "flare" : ""}`}>{dl.state === "OVERDUE" ? "Overdue" : DEADLINE_LABEL[dl.type]}</span>
                    <span className="dash__deadline-what">{[dl.companyName, dl.jobTitle].filter(Boolean).join(" — ")}</span>
                    <time className="num dash__deadline-when" dateTime={dl.dueAt} title={formatDateTime(dl.dueAt)}>
                      {relativeTime(dl.dueAt)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="dash__cols">
        <section aria-labelledby="interviews-heading" className="dash__section">
          <SectionRule id="interviews-heading" label="Interviews" meta={orbitApps.data ? pad2(interviewing.length) : undefined} />
          {interviewing.length === 0 ? (
            <p className="muted dash__quiet">No applications at the interview stage right now.</p>
          ) : (
            <ul className="dash__deadlines">
              {interviewing.slice(0, 5).map((a) => {
                const next = summary?.upcomingDeadlines.find((dl) => dl.applicationId === a.id && dl.type === "INTERVIEW");
                return (
                  <li key={a.id}>
                    <Link to={`/app/applications/${a.id}`} viewTransition className="dash__deadline" data-cursor-label="Open">
                      <span className="label signal">Interviewing</span>
                      <span className="dash__deadline-what">{[a.companyName, a.jobTitle].filter(Boolean).join(" — ")}</span>
                      <span className="num dash__deadline-when">{next ? relativeTime(next.dueAt) : "no date set"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="label">Interview preparation workspace · in development</p>
        </section>

        <section aria-labelledby="recent-heading" className="dash__section">
          <SectionRule id="recent-heading" label="Recent activity" />
          {activity.isPending ? (
            <Skeleton lines={3} />
          ) : recent.length === 0 ? (
            <p className="muted dash__quiet">Nothing yet.</p>
          ) : (
            <ul className="dash__list">
              {recent.map((e) => {
                const desc = describeActivity(e);
                return (
                  <li key={e.id} className="dash__activity">
                    <span className={desc.alert ? "flare" : undefined}>{desc.href ? <Link to={desc.href}>{desc.text}</Link> : desc.text}</span>
                    <time className="num dash__deadline-when" dateTime={e.createdAt}>
                      {relativeTime(e.createdAt)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/app/agent" viewTransition className="label label--paper">
            Full activity trail →
          </Link>
        </section>
      </div>

      <div className="dash__cols dash__cols--3">
        <section aria-labelledby="profile-heading" className="dash__section">
          <SectionRule id="profile-heading" label="Profile" />
          {d?.profile.status === "OK" && d.profile.data ? (
            <div className="dash__meter">
              <p className="num dash__meter-value">{d.profile.data.completenessPercentage}%</p>
              <div className="meter-bar" role="progressbar" aria-valuenow={d.profile.data.completenessPercentage} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
                <span style={{ width: `${d.profile.data.completenessPercentage}%` }} />
              </div>
              <Link to="/app/profile" viewTransition className="label label--paper">
                Improve profile →
              </Link>
            </div>
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              <p className="muted">{d?.profile.message ?? "Loading…"}</p>
              <ButtonLink to="/app/profile" variant="ghost" size="s">
                Create profile
              </ButtonLink>
            </div>
          )}
        </section>

        <section aria-labelledby="goals-heading" className="dash__section">
          <SectionRule id="goals-heading" label="Career goals" meta={d ? pad2(d.careerGoals.data.length) : undefined} />
          {d && d.careerGoals.data.length > 0 ? (
            <ul className="dash__list">
              {d.careerGoals.data.slice(0, 4).map((g) => (
                <li key={g.id}>{g.description}</li>
              ))}
            </ul>
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              <p className="muted">{d?.careerGoals.message ?? "Loading…"}</p>
              <ButtonLink to="/app/profile" variant="ghost" size="s">
                Add a goal
              </ButtonLink>
            </div>
          )}
        </section>

        <section aria-labelledby="matches-heading" className="dash__section">
          <SectionRule id="matches-heading" label="Job matches" meta={matches.data ? pad2(matches.data.length) : undefined} />
          {matches.data && matches.data.length > 0 ? (
            <ul className="dash__list">
              {matches.data.map((m) => (
                <li key={m.id} className="dash__activity">
                  <Link to={`/app/jobs/${m.jobId}`} viewTransition>
                    {m.job ? `${m.job.title} — ${m.job.company}` : "A role no longer in the catalog"}
                  </Link>
                  <MatchBadge match={m} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              <p className="muted">No job matches yet.</p>
              <ButtonLink to="/app/jobs" variant="ghost" size="s">
                Explore jobs
              </ButtonLink>
            </div>
          )}
        </section>
      </div>

      {d && (
        <p className="dash__offline label">
          Not yet online ·{" "}
          {[d.interviews, d.aiCoaching, d.notifications]
            .filter((s) => s.status === "NOT_AVAILABLE")
            .map((s) => s.source)
            .join(" · ")}{" "}
          ·{" "}
          <Link to="/app/agent" className="label--paper">
            Agent status →
          </Link>
        </p>
      )}

      <NewApplicationDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
