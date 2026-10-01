import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Button, Chip, EmptyState, ErrorState, Field, Readout, SectionRule, Skeleton } from "../../components/ui/primitives";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { userMessage } from "../../services/api/errors";
import type { JobApplication } from "../../types/api";
import { formatDate, humanize, pad2, percent, PRIORITY_LABEL, relativeTime } from "../../utils/format";
import { useApplicationAnalytics, useApplications } from "./api";
import { NewApplicationDialog } from "./NewApplicationDialog";
import { useListParams } from "./useListParams";
import { SplitHeadline } from "../../components/experience/motion";
import { useApprovals, useNextActions } from "../insights/api";
import { PipelineStages } from "./PipelineStages";
import "./applications.css";

const SORTS = [
  ["lastActivityAt", "Latest activity"],
  ["createdAt", "Newest"],
  ["nextDeadline", "Next deadline"],
  ["priority", "Priority"],
  ["company", "Company A–Z"],
  ["status", "Stage"],
  ["appliedAt", "Date applied"],
] as const;

function Preview({ app }: { app: JobApplication | null }) {
  if (!app) {
    return (
      <div className="apps__preview apps__preview--idle">
        <p className="label">Hover or focus a row to preview it</p>
      </div>
    );
  }
  return (
    <div className="apps__preview">
      <p className="label">{app.companyName ?? "—"}</p>
      <p className="display display-m">{app.jobTitle ?? "Untitled role"}</p>
      <dl className="apps__preview-facts">
        <div>
          <dt className="label">Stage</dt>
          <dd>
            <StatusBadge status={app.status} />
          </dd>
        </div>
        <div>
          <dt className="label">Priority</dt>
          <dd>{PRIORITY_LABEL[app.priority]}</dd>
        </div>
        <div>
          <dt className="label">Applied</dt>
          <dd className="num">{formatDate(app.appliedAt)}</dd>
        </div>
        <div>
          <dt className="label">Where</dt>
          <dd>{[app.jobLocation, app.workArrangement && humanize(app.workArrangement)].filter(Boolean).join(" · ") || "—"}</dd>
        </div>
      </dl>
      {app.tags.length > 0 && (
        <ul className="apps__tags" aria-label="Tags">
          {app.tags.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ApplicationsPage() {
  const { value, update, apiParams, hasFilters } = useListParams();
  const list = useApplications(apiParams);
  const analytics = useApplicationAnalytics();
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<JobApplication | null>(null);
  const [search, setSearch] = useState(value.q);
  const nextActions = useNextActions();
  const approvals = useApprovals();

  // Debounce typing into the URL (and therefore the API).
  useEffect(() => {
    if (search === value.q) return;
    const t = window.setTimeout(() => update({ q: search }), 280);
    return () => window.clearTimeout(t);
  }, [search]);

  const items = list.data?.data ?? [];
  // The most urgent next action for each application, from the same rules as Control.
  const nextFor = new Map<string, string>();
  for (const a of nextActions.data ?? []) {
    const id = /\/app\/applications\/([^/?#]+)/.exec(a.href)?.[1] ?? items.find((app) => app.jobPostingId && a.href === `/app/jobs/${app.jobPostingId}/apply`)?.id;
    if (id && !nextFor.has(id)) nextFor.set(id, a.title.split(":")[0]!);
  }
  const meta = list.data?.meta;
  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;
  const toggleStatus = (s: string) =>
    update({ statuses: value.statuses.includes(s) ? value.statuses.filter((x) => x !== s) : [...value.statuses, s] });

  return (
    <div className="apps">
      <header className="apps__head">
        <div className="apps__head-row">
          <div>
            <p className="label">Pipeline</p>
            <SplitHeadline text="Applications" className="display display-l" />
          </div>
          <Button variant="signal" onClick={() => setCreating(true)}>
            Track application
          </Button>
        </div>
        {analytics.data && analytics.data.total > 0 && (
          <dl className="readouts apps__readouts">
            <Readout label="Submitted" value={analytics.data.submitted} />
            <Readout label="Response rate" value={percent(analytics.data.rates.response)} />
            <Readout label="Interview rate" value={percent(analytics.data.rates.interview)} />
            <Readout label="Offer rate" value={percent(analytics.data.rates.offer)} tone={analytics.data.offers > 0 ? "signal" : undefined} />
          </dl>
        )}
      </header>

      <section aria-labelledby="list-heading" className="apps__body">
        <SectionRule id="list-heading" label="Index" meta={meta ? `${meta.total} ${meta.total === 1 ? "result" : "results"}` : undefined} />

        <div className="apps__toolbar" role="search">
          <label className="apps__search">
            <span className="visually-hidden">Search applications</span>
            <input
              className="input"
              type="search"
              placeholder="Search company, role, notes, recruiter…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {/* Field associates the label by id; wrapping the select in a <label> would pull every option into its accessible name. */}
          <Field label="Sort" className="apps__sort">
            <select className="input" value={value.sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {analytics.data && analytics.data.total > 0 && (
          <PipelineStages analytics={analytics.data} selected={value.statuses} onToggle={toggleStatus} awaitingApproval={approvals.data?.length ?? 0} />
        )}
        <div className="apps__chips" role="group" aria-label="More filters">
          <Chip pressed={value.archived} onToggle={() => update({ archived: !value.archived })}>
            Include archived
          </Chip>
        </div>

        {list.isPending ? (
          <Skeleton lines={6} />
        ) : list.isError ? (
          <ErrorState message={userMessage(list.error)} onRetry={() => list.refetch()} />
        ) : items.length === 0 ? (
          hasFilters ? (
            <EmptyState
              title="Nothing matches."
              body="Try a different search, or clear the filters to see everything."
              action={
                <Button
                  variant="ghost"
                  onClick={() => {
                    setSearch("");
                    update({ q: "", statuses: [], archived: false });
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No applications yet."
              body="Track every role you're considering or have applied to — status, deadlines, contacts and history in one place."
              action={
                <Button variant="signal" onClick={() => setCreating(true)}>
                  Track your first application
                </Button>
              }
            />
          )
        ) : (
          <div className={`apps__layout ${list.isFetching ? "is-refreshing" : ""}`}>
            <ol className="apps__list" start={(value.page - 1) * 20 + 1} onMouseLeave={() => setPreview(null)}>
              {items.map((app, i) => (
                <li key={app.id}>
                  <Link
                    to={`/app/applications/${app.id}`}
                    viewTransition
                    className="apps__row"
                    onMouseEnter={() => setPreview(app)}
                    onFocus={() => setPreview(app)}
                  >
                    <span className="num apps__index" aria-hidden="true">
                      {pad2((value.page - 1) * 20 + i + 1)}
                    </span>
                    <span className="apps__company">{app.companyName ?? "—"}</span>
                    <span className="apps__title">
                      {app.jobTitle ?? "Untitled role"}
                      <span className="apps__sub">
                        {[
                          nextFor.get(app.id) ? `Next: ${nextFor.get(app.id)}` : null,
                          app.documents.find((d) => d.type === "RESUME")?.label ? `Resume: ${app.documents.find((d) => d.type === "RESUME")!.label}` : null,
                          app.source,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <StatusBadge status={app.status} />
                    <span className={`label apps__prio apps__prio--${app.priority.toLowerCase()}`}>{PRIORITY_LABEL[app.priority]}</span>
                    <span className="num apps__when" title={`Last activity ${formatDate(app.lastActivityAt)}`}>
                      {relativeTime(app.lastActivityAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <aside className="apps__aside" aria-hidden="true">
              <Preview app={preview} />
            </aside>
          </div>
        )}

        {meta && meta.total > meta.pageSize && (
          <nav className="apps__pager" aria-label="Pagination">
            <Button variant="ghost" size="s" disabled={value.page <= 1} onClick={() => update({ page: value.page - 1 })}>
              ← Previous
            </Button>
            <span className="label num">
              Page {value.page} of {totalPages}
            </span>
            <Button variant="ghost" size="s" disabled={value.page >= totalPages} onClick={() => update({ page: value.page + 1 })}>
              Next →
            </Button>
          </nav>
        )}
      </section>

      <NewApplicationDialog open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
