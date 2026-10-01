import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { animate, useReducedMotion } from "motion/react";
import { Button, ButtonLink, EmptyState, ErrorState, LoadingBlock, Notice, SectionRule } from "../../components/ui/primitives";
import { Magnetic, Reveal } from "../../components/experience/motion";
import { useToast } from "../../components/feedback/Toasts";
import { MATCH_COLOR } from "../../components/three/universeLayout";
import { ApiError, userMessage } from "../../services/api/errors";
import type { JobMatch } from "../../types/api";
import { formatDateTime, humanize, relativeTime } from "../../utils/format";
import { useCreateApplication } from "../applications/api";
import { useJob, useMatches, useRunMatch } from "./api";
import "../applications/applications.css";
import "./jobs.css";

const RECOMMENDATION: Record<JobMatch["recommendation"], string> = {
  STRONG_MATCH: "Strong match",
  MODERATE_MATCH: "Moderate match",
  WEAK_MATCH: "Weak match",
};

/** Counts up to the score and draws the ring — skipped under reduced motion. */
function ScoreDial({ score, recommendation }: { score: number; recommendation: JobMatch["recommendation"] }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? score : 0);
  useEffect(() => {
    if (reduced) {
      setShown(score);
      return;
    }
    const controls = animate(0, score, { duration: 1.4, ease: [0.2, 0.7, 0, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [score, reduced]);
  const r = 70;
  const circumference = 2 * Math.PI * r;
  return (
    <div className="dial" role="img" aria-label={`Match score ${score} out of 100: ${RECOMMENDATION[recommendation]}`}>
      <svg viewBox="0 0 180 180" aria-hidden="true">
        <circle cx="90" cy="90" r={r} className="dial__track" />
        <circle
          cx="90"
          cy="90"
          r={r}
          className="dial__value"
          stroke={MATCH_COLOR[recommendation]}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown / 100)}
        />
      </svg>
      <p className="dial__score num" aria-hidden="true">
        {shown}
      </p>
      <p className="dial__label label" aria-hidden="true" style={{ color: MATCH_COLOR[recommendation] }}>
        {RECOMMENDATION[recommendation]}
      </p>
    </div>
  );
}

/** Turns the matcher's "not found" preconditions into guidance the user can act on. */
function MatchBlocked({ error }: { error: unknown }) {
  const message = error instanceof ApiError ? error.message : "";
  if (/career profile/i.test(message)) {
    return (
      <Notice tone="warn">
        Matching reads your profile, and you haven’t created one yet. <Link to="/app/profile">Create your profile</Link>, then match again.
      </Notice>
    );
  }
  if (/career memory/i.test(message)) {
    return (
      <Notice tone="warn">
        Matching also reads what you’ve told CareerOS you’re looking for. Add a job preference or career goal in{" "}
        <Link to="/app/memory">Career memory</Link> and set it to <strong>Use for matching</strong> — private memories are never read.
      </Notice>
    );
  }
  return <Notice tone="error">{userMessage(error)}</Notice>;
}

function MatchResult({ match, spell }: { match: JobMatch; spell: (skill: string) => string }) {
  const create = useCreateApplication();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [existing, setExisting] = useState<string | null>(null);

  async function track() {
    try {
      // Name the job explicitly: the backend refuses a match that belongs to another posting.
      const app = await create.mutateAsync({ jobPostingId: match.jobId, matchId: match.id });
      notify("Saved to your pipeline.");
      navigate(`/app/applications/${app.id}`, { viewTransition: true });
    } catch (err) {
      if (err instanceof ApiError && err.kind === "conflict" && typeof err.details?.existingApplicationId === "string") {
        setExisting(err.details.existingApplicationId);
        return;
      }
      notify(userMessage(err), "error");
    }
  }

  return (
    <div className="match">
      <ScoreDial score={match.score} recommendation={match.recommendation} />
      <div className="match__detail">
        <dl className="match__facts">
          <div>
            <dt className="label">Confidence</dt>
            <dd>{humanize(match.confidence)}</dd>
          </div>
          <div>
            <dt className="label">Computed</dt>
            <dd title={formatDateTime(match.provenance.computedAt)}>{relativeTime(match.provenance.computedAt)}</dd>
          </div>
          <div>
            <dt className="label">Method</dt>
            <dd className="num">{match.provenance.algorithmVersion}</dd>
          </div>
        </dl>
        <div>
          <p className="label">You meet · {match.matchedRequirements.length}</p>
          <ul className="req-chips">
            {match.matchedRequirements.length === 0 && <li className="muted">None of the listed requirements yet</li>}
            {match.matchedRequirements.map((r, i) => (
              <li key={r.skill} className="req-chip req-chip--met" style={{ animationDelay: `${0.4 + i * 0.06}s` }}>
                {spell(r.skill)} <span className="label">{r.kind.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label">Gaps · {match.missingRequirements.length}</p>
          <ul className="req-chips">
            {match.missingRequirements.length === 0 && <li className="muted">No gaps against the listed requirements</li>}
            {match.missingRequirements.map((r, i) => (
              <li key={r.skill} className="req-chip req-chip--gap" style={{ animationDelay: `${0.6 + i * 0.06}s` }}>
                {spell(r.skill)} <span className="label">{r.kind.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </div>
        {match.risks.length > 0 && (
          <div>
            <p className="label">Worth knowing</p>
            <ul className="match__risks">
              {match.risks.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
        {existing ? (
          <Notice tone="warn">
            This role is already in your pipeline. <Link to={`/app/applications/${existing}`}>Open the application</Link>.
          </Notice>
        ) : (
          <div className="row wrap">
            <Magnetic>
              <ButtonLink to={`/app/jobs/${match.jobId}/apply`} variant="signal" cursorLabel="Apply">
                Easy Apply
              </ButtonLink>
            </Magnetic>
            <Button variant="ghost" onClick={() => void track()} loading={create.isPending} data-cursor-label="Save">
              Save for later
            </Button>
          </div>
        )}
        <p className="muted match__note">
          Scores compare the skills and experience in your profile with this posting’s listed requirements. They’re a guide to fit, not a prediction of an
          outcome.
        </p>
      </div>
    </div>
  );
}

/**
 * React Router reuses a route element when only its params change, so
 * moving from one job to another (back/forward, in-page links) would keep
 * the previous job's match and tracking state. Keying by job id gives
 * every posting a fresh page.
 */
export function JobDetailRoute() {
  const { jobId = "" } = useParams();
  return <JobDetailPage key={jobId} jobId={jobId} />;
}

export function JobDetailPage({ jobId }: { jobId: string }) {
  const job = useJob(jobId);
  const matches = useMatches(50);
  const run = useRunMatch(jobId);
  const previous = matches.data?.find((m) => m.jobId === jobId);
  // Never show (or apply with) a match computed for a different posting.
  const fresh = run.data?.jobId === jobId ? run.data : undefined;
  const current: JobMatch | undefined = fresh ?? previous;

  if (job.isPending) return <LoadingBlock label="Loading role" />;
  if (job.isError) {
    return job.error instanceof ApiError && job.error.kind === "not_found" ? (
      <EmptyState title="This role isn’t in the catalog." body="It may have been removed." action={<Link to="/app/jobs">Back to jobs</Link>} />
    ) : (
      <ErrorState message={userMessage(job.error)} onRetry={() => job.refetch()} />
    );
  }
  const j = job.data;
  // The matcher compares case-insensitively and reports lowercase; show the posting's own spelling.
  const spellings = new Map([...j.requiredSkills, ...j.preferredSkills].map((s) => [s.toLowerCase(), s]));
  const spell = (skill: string) => spellings.get(skill.toLowerCase()) ?? skill;

  return (
    <article className="detail">
      <nav aria-label="Breadcrumb" className="label">
        <Link to="/app/jobs" viewTransition>
          Jobs
        </Link>{" "}
        / {j.company}
      </nav>
      <header className="detail__head">
        <div className="detail__title-block">
          <p className="label label--paper">{j.company}</p>
          <h1 className="display display-l">{j.title}</h1>
          <p className="muted">
            {j.location} · {humanize(j.employmentType.replace(/-/g, "_"))}
            {j.minExperienceYears !== null && ` · ${j.minExperienceYears}+ years`}
            {j.status !== "ACTIVE" && ` · ${humanize(j.status)}`}
          </p>
          {j.description && <p className="detail__desc">{j.description}</p>}
        </div>
        {j.status === "ACTIVE" && (
          <div className="detail__cta">
            <Magnetic>
              <ButtonLink to={`/app/jobs/${j.id}/apply`} variant="signal" size="l" cursorLabel="Apply">
                Easy Apply
              </ButtonLink>
            </Magnetic>
            <p className="label">
              {j.questions.length ? `${j.questions.length} question${j.questions.length === 1 ? "" : "s"} · most answered from your profile` : "No extra questions"}
            </p>
          </div>
        )}
      </header>

      <div className="detail__cols">
        <section aria-labelledby="match-heading" className="stack" style={{ gap: 22 }}>
          <SectionRule id="match-heading" label="Your match" />
          {current ? (
            <Reveal>
              <MatchResult match={current} spell={spell} />
            </Reveal>
          ) : (
            <p className="muted">See how this role fits your profile — which requirements you meet, and where the gaps are.</p>
          )}
          {run.isError && <MatchBlocked error={run.error} />}
          <div>
            <Button variant={current ? "ghost" : "signal"} onClick={() => run.mutate()} loading={run.isPending} data-cursor-label="Match">
              {current ? "Re-run match" : "Match me to this role"}
            </Button>
          </div>
        </section>

        <section aria-labelledby="req-heading" className="stack" style={{ gap: 22 }}>
          <SectionRule id="req-heading" label="Requirements" />
          <div>
            <p className="label">Required</p>
            <ul className="apps__tags req-list">
              {j.requiredSkills.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          {j.preferredSkills.length > 0 && (
            <div>
              <p className="label">Nice to have</p>
              <ul className="apps__tags req-list">
                {j.preferredSkills.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}
          {j.questions.length > 0 && (
            <div>
              <p className="label">This application asks</p>
              <ul className="detail__questions">
                {j.questions.map((q) => (
                  <li key={q.key}>
                    {q.label}
                    {!q.required && <span className="label"> · optional</span>}
                    {q.sensitive && <span className="label signal"> · you confirm it</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="label">Source · {j.source} · updated {relativeTime(j.updatedAt)}</p>
        </section>
      </div>
    </article>
  );
}
