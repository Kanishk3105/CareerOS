import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "react-router";
import { Chip, EmptyState, ErrorState, OrbitMark, SectionRule, Skeleton } from "../../components/ui/primitives";
import { Reveal, SplitHeadline } from "../../components/experience/motion";
import { useLive3D } from "../../hooks/usePreferences";
import { userMessage } from "../../services/api/errors";
import { formatDate } from "../../utils/format";
import { useDashboard } from "../dashboard/api";
import { useActivity } from "./api";
import { ActivityKind, describeActivity, HIDDEN_EVENTS } from "./describe";
import "./agent.css";

const AgentCoreScene = lazy(() => import("../../components/three/AgentCoreScene"));

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

function AgentStatus() {
  const dashboard = useDashboard();
  const live = useLive3D();
  // The backend reports the AI modules' availability; nothing here is assumed.
  const coaching = dashboard.data?.aiCoaching;
  const online = coaching?.status === "OK";
  return (
    <div className="agent-status">
      <div className="agent-status__visual" aria-hidden="true">
        {live ? (
          <Suspense fallback={<OrbitMark size={64} />}>
            <AgentCoreScene online={online} />
          </Suspense>
        ) : (
          <div className="agent-status__fallback">
            <OrbitMark size={72} />
          </div>
        )}
      </div>
      <div className="agent-status__text">
        <p className="label">
          <span className={`agent-status__dot ${online ? "is-online" : ""}`} aria-hidden="true" /> Agent status
        </p>
        <p className="display display-m">{dashboard.isPending ? "Checking…" : online ? "Online" : "Not online yet"}</p>
        <p className="muted">
          {online
            ? "The agent is working on your behalf. Every action it proposes waits for your approval below."
            : "The CareerOS agent is still being built. When it arrives it will draft follow-ups, flag deadlines and prepare applications — and nothing it proposes will happen until you approve it here."}
        </p>
        {coaching && !online && <p className="label">Reported by the platform · {coaching.source}</p>}
      </div>
    </div>
  );
}

export function AgentPage() {
  const activity = useActivity(100);
  const [filter, setFilter] = useState<"all" | ActivityKind>("all");

  const days = useMemo(() => {
    const entries = (activity.data ?? [])
      .filter((e) => !HIDDEN_EVENTS.has(e.eventType))
      .map((e) => ({ entry: e, d: describeActivity(e) }))
      .filter(({ d }) => filter === "all" || d.kind === filter);
    const groups = new Map<string, typeof entries>();
    for (const item of entries) {
      const key = formatDate(item.entry.createdAt);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups.entries()];
  }, [activity.data, filter]);

  return (
    <div className="agent">
      <header className="agent__head">
        <p className="label">Agent & activity</p>
        <SplitHeadline text="Everything done on your behalf." accent={["behalf."]} className="display display-l" />
      </header>

      <Reveal>
        <AgentStatus />
      </Reveal>

      <section aria-labelledby="approvals-heading" className="stack" style={{ gap: 18 }}>
        <SectionRule id="approvals-heading" label="Waiting for your approval" meta="00" />
        <EmptyState
          title="Nothing waiting."
          body="Approvals appear here once the agent is online. Until then, nothing in CareerOS acts without you doing it yourself."
        />
      </section>

      <section aria-labelledby="trail-heading" className="stack" style={{ gap: 18 }}>
        <SectionRule id="trail-heading" label="Activity trail" meta={activity.data ? `${days.reduce((n, [, items]) => n + items.length, 0)} events` : undefined} />
        <div className="apps__chips" role="group" aria-label="Filter activity">
          <Chip pressed={filter === "all"} onToggle={() => setFilter("all")}>
            All
          </Chip>
          <Chip pressed={filter === "application"} onToggle={() => setFilter("application")}>
            Applications
          </Chip>
          <Chip pressed={filter === "security"} onToggle={() => setFilter("security")}>
            Account & security
          </Chip>
        </div>
        {activity.isPending ? (
          <Skeleton lines={6} />
        ) : activity.isError ? (
          <ErrorState message={userMessage(activity.error)} onRetry={() => activity.refetch()} />
        ) : days.length === 0 ? (
          <p className="muted">No activity yet.</p>
        ) : (
          <div className="trail">
            {days.map(([day, items]) => (
              <div key={day} className="trail__day">
                <h3 className="label label--paper trail__date">{day}</h3>
                <ol className="trail__list">
                  {items.map(({ entry, d }) => (
                    <li key={entry.id} className={`trail__item ${d.alert ? "is-alert" : ""}`}>
                      <time className="num trail__time" dateTime={entry.createdAt}>
                        {timeFmt.format(new Date(entry.createdAt))}
                      </time>
                      <span className={`trail__dot trail__dot--${d.kind}`} aria-hidden="true" />
                      <span className="trail__text">
                        {d.href ? (
                          <Link to={d.href} viewTransition data-cursor-label="Open">
                            {d.text}
                          </Link>
                        ) : (
                          d.text
                        )}
                      </span>
                      <span className="label trail__kind">{d.kind === "application" ? "Application" : "Account"}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
