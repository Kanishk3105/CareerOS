import { useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ButtonLink, EmptyState, ErrorState, Readout, SectionRule, Skeleton } from "../../components/ui/primitives";
import { Reveal, SplitHeadline } from "../../components/experience/motion";
import { userMessage } from "../../services/api/errors";
import type { ApplicationStatus } from "../../types/api";
import { percent, STATUS_COLOR, STATUS_LABEL } from "../../utils/format";
import { useApplicationAnalytics, useApplications } from "../applications/api";
import { monthlyCounts } from "./trend";
import "./analytics.css";

const STAGES: ApplicationStatus[] = ["PLANNED", "DRAFT", "APPLIED", "SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN", "ARCHIVED"];

/** A bar that grows into place when scrolled into view (instant under reduced motion). */
function Bar({ value, max, color, label, count, delay = 0 }: { value: number; max: number; color: string; label: string; count: string; delay?: number }) {
  const reduced = useReducedMotion();
  const width = max === 0 ? 0 : Math.max(value > 0 ? 2 : 0, (value / max) * 100);
  return (
    <li className="bar">
      <span className="bar__label">{label}</span>
      <span className="bar__track" aria-hidden="true">
        <motion.span
          className="bar__fill"
          style={{ background: color }}
          initial={reduced ? false : { width: 0 }}
          whileInView={{ width: `${width}%` }}
          animate={reduced ? { width: `${width}%` } : undefined}
          viewport={{ once: true }}
          transition={{ duration: 1.1, delay, ease: [0.2, 0.7, 0, 1] }}
        />
      </span>
      <span className="num bar__count">{count}</span>
    </li>
  );
}

export function AnalyticsPage() {
  const analytics = useApplicationAnalytics();
  const all = useApplications({ pageSize: 100, sort: "createdAt", includeArchived: true });

  const months = useMemo(() => monthlyCounts((all.data?.data ?? []).map((a) => a.createdAt), new Date()), [all.data]);
  const monthMax = Math.max(1, ...months.map((m) => m.count));

  if (analytics.isPending) return <Skeleton height={420} />;
  if (analytics.isError) return <ErrorState message={userMessage(analytics.error)} onRetry={() => analytics.refetch()} />;
  const a = analytics.data;

  const funnel = [
    { label: "Submitted", value: a.submitted, color: "var(--paper)" },
    { label: "Got a response", value: a.responded, color: "var(--orbit)" },
    { label: "Interviewed", value: a.interviewed, color: "var(--signal)" },
    { label: "Offer", value: a.offers, color: "var(--signal)" },
    { label: "Accepted", value: a.accepted, color: "var(--ok)" },
  ];
  const stageMax = Math.max(...STAGES.map((s) => a.byStatus[s] ?? 0));
  const truncated = (all.data?.meta.total ?? 0) > (all.data?.data.length ?? 0);

  return (
    <div className="analytics">
      <header className="analytics__head">
        <p className="label">Analytics</p>
        <SplitHeadline text="Your search, measured honestly." accent={["honestly."]} className="display display-l" />
        <dl className="readouts analytics__readouts">
          <Readout label="Applications" value={a.total} />
          <Readout label="Active" value={a.active} />
          <Readout label="Response rate" value={percent(a.rates.response)} />
          <Readout label="Interview rate" value={percent(a.rates.interview)} />
          <Readout label="Offer rate" value={percent(a.rates.offer)} tone={a.offers > 0 ? "signal" : undefined} />
        </dl>
      </header>

      {a.total === 0 ? (
        <EmptyState
          title="Nothing to measure yet."
          body="Analytics are calculated from your own applications. Track a few and your funnel, stages and monthly activity appear here."
          action={
            <ButtonLink to="/app/applications" variant="signal">
              Go to applications
            </ButtonLink>
          }
        />
      ) : (
        <>
          <div className="analytics__cols">
            <Reveal as="section" className="stack analytics__panel">
              <SectionRule label="Funnel" meta={`of ${a.submitted} submitted`} />
              <ol className="bars">
                {funnel.map((f, i) => (
                  <Bar key={f.label} label={f.label} value={f.value} max={Math.max(1, a.submitted)} color={f.color} count={String(f.value)} delay={i * 0.08} />
                ))}
              </ol>
              <p className="muted analytics__note">
                Rates use submitted applications as the base — plans and drafts never had a chance to get a reply. They describe your history, not your odds.
              </p>
            </Reveal>

            <Reveal as="section" className="stack analytics__panel" delay={0.1}>
              <SectionRule label="By stage" meta={`${a.total} total`} />
              <ol className="bars">
                {STAGES.filter((s) => (a.byStatus[s] ?? 0) > 0).map((s, i) => (
                  <Bar key={s} label={STATUS_LABEL[s]} value={a.byStatus[s]} max={stageMax} color={STATUS_COLOR[s]} count={String(a.byStatus[s])} delay={i * 0.05} />
                ))}
              </ol>
            </Reveal>
          </div>

          <Reveal as="section" className="stack analytics__panel">
            <SectionRule label="Monthly activity" meta="applications tracked · last 6 months" />
            <ol className="columns" aria-label="Applications tracked per month">
              {months.map((m, i) => (
                <li key={m.key} className="column">
                  <span className="num column__count">{m.count}</span>
                  <span className="column__track" aria-hidden="true">
                    <motion.span
                      className="column__fill"
                      initial={{ height: 0 }}
                      whileInView={{ height: `${(m.count / monthMax) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, delay: i * 0.07, ease: [0.2, 0.7, 0, 1] }}
                    />
                  </span>
                  <span className="label">{m.label}</span>
                </li>
              ))}
            </ol>
            {truncated && <p className="muted analytics__note">Monthly activity covers your 100 most recent applications.</p>}
          </Reveal>

          <Reveal as="section" className="stack analytics__panel">
            <SectionRule label="Outcomes" />
            <dl className="readouts">
              <Readout label="Accepted" value={a.accepted} tone={a.accepted > 0 ? "signal" : "muted"} />
              <Readout label="Rejected" value={a.rejected} tone={a.rejected > 0 ? "flare" : "muted"} />
              <Readout label="Withdrawn" value={a.withdrawn} tone="muted" />
              <Readout label="Archived" value={a.archived} tone="muted" />
            </dl>
          </Reveal>
        </>
      )}
    </div>
  );
}
