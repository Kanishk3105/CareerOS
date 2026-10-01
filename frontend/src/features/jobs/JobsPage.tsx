import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { EmptyState, ErrorState, Readout, SectionRule, Skeleton, Button } from "../../components/ui/primitives";
import { Reveal, SplitHeadline } from "../../components/experience/motion";
import { layoutUniverse, MATCH_COLOR, MatchLevel, UniverseStar } from "../../components/three/universeLayout";
import { useLighter3D, useLive3D } from "../../hooks/usePreferences";
import { userMessage } from "../../services/api/errors";
import type { JobPosting, MatchSummary } from "../../types/api";
import { humanize, pad2, relativeTime } from "../../utils/format";
import { useJobs, useMatches } from "./api";
import { useRecommendations } from "../insights/api";
import { RecommendationCard } from "../insights/components";
import "../applications/applications.css";
import "../../components/three/orbit.css";
import "./jobs.css";

const JobUniverseScene = lazy(() => import("../../components/three/JobUniverseScene"));

const MATCH_LABEL: Record<Exclude<MatchLevel, null>, string> = {
  STRONG_MATCH: "Strong match",
  MODERATE_MATCH: "Moderate match",
  WEAK_MATCH: "Weak match",
};

/** Latest match per job (matches arrive newest first). */
export function latestMatchByJob(matches: MatchSummary[]): Map<string, MatchSummary> {
  const map = new Map<string, MatchSummary>();
  for (const m of matches) if (!map.has(m.jobId)) map.set(m.jobId, m);
  return map;
}

export function MatchBadge({ match }: { match: Pick<MatchSummary, "score" | "recommendation"> | undefined }) {
  if (!match) return <span className="label muted">Not scored</span>;
  return (
    <span className="match-badge" style={{ color: MATCH_COLOR[match.recommendation] }}>
      <span className="num">{match.score}</span> {MATCH_LABEL[match.recommendation]}
    </span>
  );
}

function UniverseSvg({ stars, onSelect }: { stars: UniverseStar[]; onSelect: (id: string) => void }) {
  return (
    <svg className="orbit-svg" viewBox="-8 -5 16 10" aria-hidden="true">
      <circle r={0.25} fill="var(--paper)" />
      {stars.map((s) => (
        <circle
          key={s.id}
          cx={s.x}
          cy={s.z * 0.6}
          r={s.size}
          fill={s.match ? MATCH_COLOR[s.match] : "var(--paper)"}
          opacity={s.match ? 1 : 0.7}
          style={{ cursor: "pointer" }}
          onClick={() => onSelect(s.id)}
        />
      ))}
    </svg>
  );
}

type Score = Pick<MatchSummary, "score" | "recommendation">;

function Universe({ jobs, matches }: { jobs: JobPosting[]; matches: Map<string, Score> }) {
  const live = useLive3D();
  const compact = useLighter3D();
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<UniverseStar | null>(null);
  const stars = useMemo(
    () => layoutUniverse(jobs.map((j) => ({ id: j.id, label: `${j.title} — ${j.company}`, match: matches.get(j.id)?.recommendation ?? null }))),
    [jobs, matches]
  );
  const open = (id: string) => navigate(`/app/jobs/${id}`, { viewTransition: true });

  return (
    <div className="universe" role="img" aria-label={`Job universe: ${jobs.length} postings shown as stars; matched roles are coloured. The same postings are listed below.`}>
      {live ? (
        <Suspense fallback={<UniverseSvg stars={stars} onSelect={open} />}>
          <div className="orbit__canvas">
            <JobUniverseScene stars={stars} onHover={setHovered} onSelect={open} compact={compact} />
          </div>
        </Suspense>
      ) : (
        <UniverseSvg stars={stars} onSelect={open} />
      )}
      <div className="universe__readout" aria-hidden="true">
        {hovered ? (
          <>
            <span className="label">{hovered.match ? MATCH_LABEL[hovered.match] : "Not matched yet"}</span>
            <span className="orbit__readout-title">{hovered.label}</span>
          </>
        ) : (
          <>
            <span className="label orbit__hint--pointer">Each star is a live posting · coloured by how well it fits your profile</span>
            <span className="label orbit__hint--touch">Tap a star to open the role</span>
          </>
        )}
      </div>
      <ul className="universe__key label" aria-hidden="true">
        <li>
          <i style={{ background: MATCH_COLOR.STRONG_MATCH }} /> Strong
        </li>
        <li>
          <i style={{ background: MATCH_COLOR.MODERATE_MATCH }} /> Moderate
        </li>
        <li>
          <i style={{ background: MATCH_COLOR.WEAK_MATCH }} /> Weak
        </li>
        <li>
          <i style={{ background: "var(--paper)" }} /> Unmatched
        </li>
      </ul>
    </div>
  );
}

export function JobsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(q);
  const jobs = useJobs({ search: q || undefined, page, pageSize: 24 });
  const matchesQuery = useMatches(50);
  const recs = useRecommendations();
  // Live scores for every posting (recommendations), falling back to a stored match.
  const matches = useMemo(() => {
    const map = new Map<string, Score>(latestMatchByJob(matchesQuery.data ?? []));
    for (const item of recs.data?.data?.sections.flatMap((x) => x.items) ?? []) map.set(item.job.id, item);
    return map;
  }, [matchesQuery.data, recs.data]);
  const top = recs.data?.data?.top ?? [];
  const [preview, setPreview] = useState<JobPosting | null>(null);

  useEffect(() => {
    if (search === q) return;
    const t = window.setTimeout(() => {
      const next = new URLSearchParams(params);
      if (search.trim()) next.set("q", search.trim());
      else next.delete("q");
      next.delete("page");
      setParams(next, { replace: true });
    }, 280);
    return () => window.clearTimeout(t);
  }, [search]);

  const items = jobs.data?.data ?? [];
  const meta = jobs.data?.meta;
  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;
  const strong = [...matches.values()].filter((m) => m.recommendation === "STRONG_MATCH").length;
  const goTo = (p: number) => {
    const next = new URLSearchParams(params);
    if (p > 1) next.set("page", String(p));
    else next.delete("page");
    setParams(next);
  };

  return (
    <div className="jobs">
      <header className="jobs__head">
        <p className="label">Job universe</p>
        <SplitHeadline text="Roles, in view." accent={["view."]} className="display display-l" />
        <dl className="readouts jobs__readouts">
          <Readout label="Active postings" value={meta ? meta.total : "—"} />
          <Readout label="Scored for you" value={recs.data ? matches.size : "—"} />
          <Readout label="Strong fits" value={recs.data ? strong : "—"} tone={strong > 0 ? "signal" : undefined} />
        </dl>
      </header>

      {jobs.isPending ? (
        <Skeleton height={380} />
      ) : jobs.isError ? (
        <ErrorState message={userMessage(jobs.error)} onRetry={() => jobs.refetch()} />
      ) : meta && meta.total === 0 && !q ? (
        <EmptyState
          title="The universe is empty for now."
          body="There are no postings in the job catalog yet. Connecting outside job sources is still in development."
        />
      ) : (
        <>
          {top.length > 0 && !q && (
            <section aria-labelledby="top-jobs-heading" className="jobs__body">
              <SectionRule id="top-jobs-heading" label="Recommended for you" meta={<Link to="/app/recommendations">All recommendations →</Link>} />
              <div className="jobs__top">
                {top.map((item, i) => (
                  <RecommendationCard key={item.job.id} item={item} index={i + 1} />
                ))}
              </div>
            </section>
          )}
          {items.length > 0 && (
            <Reveal>
              <Universe jobs={items} matches={matches} />
            </Reveal>
          )}

          <section aria-labelledby="catalog-heading" className="jobs__body">
            <SectionRule id="catalog-heading" label="Catalog" meta={meta ? `${meta.total} ${meta.total === 1 ? "posting" : "postings"}` : undefined} />
            <div role="search" className="jobs__toolbar">
              <label className="apps__search">
                <span className="visually-hidden">Search jobs</span>
                <input className="input" type="search" placeholder="Search role, company, location or skill…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </label>
            </div>
            {items.length === 0 ? (
              <EmptyState
                title="Nothing matches that search."
                body="Try a skill, a company or a city."
                action={
                  <Button variant="ghost" onClick={() => setSearch("")}>
                    Clear search
                  </Button>
                }
              />
            ) : (
              <div className={`apps__layout ${jobs.isFetching ? "is-refreshing" : ""}`}>
                <ol className="apps__list" onMouseLeave={() => setPreview(null)}>
                  {items.map((job, i) => (
                    <li key={job.id}>
                      <Link
                        to={`/app/jobs/${job.id}`}
                        viewTransition
                        className="jobs__row"
                        data-cursor-label="Open"
                        onMouseEnter={() => setPreview(job)}
                        onFocus={() => setPreview(job)}
                      >
                        <span className="num apps__index" aria-hidden="true">
                          {pad2((page - 1) * 24 + i + 1)}
                        </span>
                        <span className="apps__company">{job.company}</span>
                        <span className="apps__title">{job.title}</span>
                        <span className="label">{job.location}</span>
                        <MatchBadge match={matches.get(job.id)} />
                      </Link>
                    </li>
                  ))}
                </ol>
                <aside className="apps__aside" aria-hidden="true">
                  {preview ? (
                    <div className="apps__preview">
                      <p className="label">{preview.company}</p>
                      <p className="display display-m">{preview.title}</p>
                      <p className="label">Required</p>
                      <ul className="apps__tags">
                        {preview.requiredSkills.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                      <p className="muted">
                        {humanize(preview.employmentType.replace(/-/g, "_"))} · {preview.location}
                        {preview.minExperienceYears !== null && ` · ${preview.minExperienceYears}+ yrs`}
                      </p>
                      <p className="label">Updated {relativeTime(preview.updatedAt)}</p>
                    </div>
                  ) : (
                    <div className="apps__preview apps__preview--idle">
                      <p className="label">Hover or focus a role to preview it</p>
                    </div>
                  )}
                </aside>
              </div>
            )}
            {meta && meta.total > meta.pageSize && (
              <nav className="apps__pager" aria-label="Pagination">
                <Button variant="ghost" size="s" disabled={page <= 1} onClick={() => goTo(page - 1)}>
                  ← Previous
                </Button>
                <span className="label num">
                  Page {page} of {totalPages}
                </span>
                <Button variant="ghost" size="s" disabled={page >= totalPages} onClick={() => goTo(page + 1)}>
                  Next →
                </Button>
              </nav>
            )}
          </section>
        </>
      )}
    </div>
  );
}
