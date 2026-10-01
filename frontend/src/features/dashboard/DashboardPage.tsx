import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ButtonLink, EmptyState, ErrorState, Readout, SectionRule, Skeleton, Button } from "../../components/ui/primitives";
import { PipelineOrbit } from "../../components/three/PipelineOrbit";
import { userMessage } from "../../services/api/errors";
import { DEADLINE_LABEL, formatDateTime, percent, relativeTime, pad2 } from "../../utils/format";
import { useApplicationAnalytics, useApplications } from "../applications/api";
import { NewApplicationDialog } from "../applications/NewApplicationDialog";
import { useDashboard } from "./api";
import { Reveal, SplitHeadline } from "../../components/experience/motion";
import { useActivity } from "../agent/api";
import { describeActivity, HIDDEN_EVENTS } from "../agent/describe";
import { useAgents, useApprovals, useNextActions, useReadiness, useRecommendations, useRefreshAgents } from "../insights/api";
import { AgentStrip, NextActionHero, NextActionList, ReadinessMeter, RecommendationCard } from "../insights/components";
import { ResumeDropzone } from "../resumes/ResumePanel";
import { countdown } from "../interviews/api";
import "./dashboard.css";

function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

// One automatic catch-up per page load, even under StrictMode's double effects.
let lastAutoRefresh = 0;

export function DashboardPage() {
  const dashboard = useDashboard();
  const analytics = useApplicationAnalytics();
  const orbitApps = useApplications({ pageSize: 100, sort: "lastActivityAt" });
  const [creating, setCreating] = useState(false);
  const activity = useActivity(20);
  const nextActions = useNextActions();
  const recs = useRecommendations();
  const readiness = useReadiness();
  const agents = useAgents();
  const approvals = useApprovals();
  const refresh = useRefreshAgents();
  const recent = (activity.data ?? []).filter((e) => !HIDDEN_EVENTS.has(e.eventType)).slice(0, 5);
  // Interview preparation (SRS-006): active plans, and interview-stage applications without one.
  const preps = (dashboard.data?.interviews.data ?? []).slice().sort((a, b) => (a.interviewAt ?? "9").localeCompare(b.interviewAt ?? "9"));
  const unprepared = (orbitApps.data?.data ?? []).filter((a) => a.status === "INTERVIEWING" && !preps.some((p) => p.applicationId === a.id));

  // Agents only read and compute; letting the due ones catch up keeps "what's new" current.
  useEffect(() => {
    if (Date.now() - lastAutoRefresh < 5000) return;
    lastAutoRefresh = Date.now();
    refresh.mutate();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const overdueIds = useMemo(
    () => new Set((dashboard.data?.applications.data.upcomingDeadlines ?? []).filter((d) => d.state === "OVERDUE").map((d) => d.applicationId)),
    [dashboard.data]
  );

  const d = dashboard.data;
  const name = d?.profile.data?.displayName;
  const summary = d?.applications.data;
  const actions = nextActions.data ?? [];
  const [hero, ...rest] = actions;
  const recData = recs.data?.data ?? null;
  const high = recData?.sections.find((s) => s.key === "HIGH_ALIGNMENT")?.items.length ?? 0;
  const pending = approvals.data?.length ?? 0;
  const discovery = agents.data?.find((a) => a.key === "JOB_DISCOVERY")?.lastRun;
  const newPostings = Array.isArray(discovery?.details.newJobIds) ? (discovery.details.newJobIds as string[]).length : 0;

  const status = [
    actions.filter((a) => a.priority >= 84).length ? `${actions.filter((a) => a.priority >= 84).length} need${actions.filter((a) => a.priority >= 84).length === 1 ? "s" : ""} you now` : null,
    high ? `${high} role${high === 1 ? "" : "s"} align strongly` : null,
    pending ? `${pending} proposal${pending === 1 ? "" : "s"} waiting for approval` : null,
  ].filter(Boolean);

  return (
    <div className="dash">
      <header className="dash__head">
        <p className="label">Control {d && <>· updated {formatDateTime(d.generatedAt)}</>}</p>
        <SplitHeadline text={`${greeting()}${name ? `, ${name}.` : "."}`} className="display display-l dash__title" />
        <p className="dash__status" aria-live="polite">
          {nextActions.isPending ? "Checking what matters today…" : status.length ? status.join(" · ") : "Nothing urgent. Here's where things stand."}
        </p>
        {dashboard.isError ? (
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

      <section aria-labelledby="next-heading" className="dash__section">
        <SectionRule id="next-heading" label="What to do next" meta={nextActions.data ? pad2(actions.length) : undefined} />
        {nextActions.isPending ? (
          <Skeleton height={180} />
        ) : nextActions.isError ? (
          <ErrorState message={userMessage(nextActions.error)} onRetry={() => nextActions.refetch()} />
        ) : !hero ? (
          <p className="muted dash__quiet">You're all caught up. New recommendations and follow-ups appear here as things change.</p>
        ) : (
          <div className="dash__next">
            <Reveal>
              <NextActionHero action={hero} />
            </Reveal>
            {rest.length > 0 && <NextActionList actions={rest.slice(0, 6)} start={2} />}
          </div>
        )}
        {hero?.kind === "UPLOAD_RESUME" && <ResumeDropzone compact />}
      </section>

      <section aria-labelledby="doing-heading" className="dash__section">
        <SectionRule id="doing-heading" label="What CareerOS is doing" meta={refresh.isPending ? "updating…" : agents.data ? `${agents.data.filter((a) => a.lastRun).length} of ${agents.data.length} agents have run` : undefined} />
        {agents.isPending ? <Skeleton height={140} /> : agents.isError ? <ErrorState message={userMessage(agents.error)} onRetry={() => agents.refetch()} /> : <AgentStrip agents={agents.data} />}
        <p className="dash__note">
          {newPostings > 0 && <span className="signal">{newPostings} new posting{newPostings === 1 ? "" : "s"} since the last scan. </span>}
          Agents only read and analyse on their own. Anything that changes your pipeline waits for your approval —{" "}
          <Link to="/app/agent" viewTransition className="label--paper">
            {pending ? `review ${pending} now →` : "see the agents →"}
          </Link>
        </p>
      </section>

      <section aria-labelledby="recs-heading" className="dash__section">
        <SectionRule id="recs-heading" label="Recommended for you" meta={recData ? `${recData.basis.jobsConsidered} roles scored` : undefined} />
        {recs.isPending ? (
          <Skeleton height={220} />
        ) : recs.isError ? (
          <ErrorState message={userMessage(recs.error)} onRetry={() => recs.refetch()} />
        ) : !recData ? (
          <p className="muted dash__quiet">Recommendations appear once CareerOS has your profile — upload your resume to start.</p>
        ) : recData.top.length === 0 ? (
          <div className="stack" style={{ gap: 12 }}>
            <p className="muted">No strong fits yet — see stretch and skill-building roles.</p>
            <ButtonLink to="/app/recommendations" variant="ghost" size="s">
              Open recommendations
            </ButtonLink>
          </div>
        ) : (
          <>
            <div className="dash__recs">
              {recData.top.map((item, i) => (
                <Reveal key={item.job.id} delay={i * 0.06}>
                  <RecommendationCard item={item} index={i + 1} />
                </Reveal>
              ))}
            </div>
            <Link to="/app/recommendations" viewTransition className="label label--paper">
              All recommendations{recData.direction ? ` · strongest direction: ${recData.direction.role}` : ""} →
            </Link>
          </>
        )}
      </section>

      <section aria-labelledby="pipeline-heading" className="dash__section">
        <SectionRule id="pipeline-heading" label="Pipeline" meta={orbitApps.data ? `${orbitApps.data.meta.total} tracked` : undefined} />
        {orbitApps.isPending ? (
          <Skeleton height={420} />
        ) : orbitApps.isError ? (
          <ErrorState message={userMessage(orbitApps.error)} onRetry={() => orbitApps.refetch()} />
        ) : orbitApps.data.data.length === 0 ? (
          <EmptyState
            title="Your orbit is empty."
            body="Apply with Easy Apply or track a role, and it appears here on the ring for its stage. The closer to the centre, the closer to an offer."
            action={
              <Button variant="ghost" onClick={() => setCreating(true)}>
                Track an application yourself
              </Button>
            }
          />
        ) : (
          <PipelineOrbit applications={orbitApps.data.data} overdueIds={overdueIds} />
        )}
      </section>

      <div className="dash__cols">
        <section aria-labelledby="ready-heading" className="dash__section">
          <SectionRule id="ready-heading" label="Readiness" />
          {readiness.data ? (
            <div className="stack" style={{ gap: 22 }}>
              <ReadinessMeter readiness={readiness.data.profile} label="Career understanding" compact />
              <ReadinessMeter readiness={readiness.data.application} label="Ready to apply" compact />
              <Link to="/app/profile" viewTransition className="label label--paper">
                See what's missing →
              </Link>
            </div>
          ) : (
            <Skeleton lines={3} />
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
          <SectionRule id="interviews-heading" label="Interviews" meta={pad2(preps.length + unprepared.length)} />
          {preps.length === 0 && unprepared.length === 0 ? (
            <p className="muted dash__quiet">No interviews coming up. When an application reaches the interview stage, CareerOS can build a practice plan for it.</p>
          ) : (
            <ul className="dash__deadlines">
              {preps.slice(0, 5).map((p) => (
                <li key={p.prepId}>
                  <Link to={`/app/interviews/${p.prepId}`} viewTransition className="dash__deadline" data-cursor-label="Practise">
                    <span className="label signal">{p.interviewAt ? countdown(p.interviewAt) : "Preparing"}</span>
                    <span className="dash__deadline-what">{`${p.role} — ${p.company}`}</span>
                    <span className="num dash__deadline-when">{p.interviewAt ? formatDateTime(p.interviewAt) : "no date set"}</span>
                  </Link>
                </li>
              ))}
              {unprepared.slice(0, 3).map((a) => (
                <li key={a.id}>
                  <Link to={`/app/interviews/new?applicationId=${a.id}`} viewTransition className="dash__deadline" data-cursor-label="Prepare">
                    <span className="label">Not prepared</span>
                    <span className="dash__deadline-what">{[a.jobTitle, a.companyName].filter(Boolean).join(" — ")}</span>
                    <span className="num dash__deadline-when">Start preparing →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/app/interviews" viewTransition className="label label--paper">
            All interview preparation →
          </Link>
        </section>

        <section aria-labelledby="recent-heading" className="dash__section">
          <SectionRule id="recent-heading" label="What's new" />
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

      {d && (
        <p className="dash__offline label">
          Not yet online ·{" "}
          {[d.notifications]
            .filter((s) => s.status === "NOT_AVAILABLE")
            .map((s) => s.source)
            .join(" · ")}{" "}
          · External job boards and employer delivery aren't connected yet
        </p>
      )}

      <NewApplicationDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
