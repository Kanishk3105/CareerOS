import { lazy, Suspense, useMemo, useState } from "react";
import { Link } from "react-router";
import { Button, Chip, EmptyState, ErrorState, OrbitMark, SectionRule, Skeleton } from "../../components/ui/primitives";
import { Reveal, SplitHeadline } from "../../components/experience/motion";
import { useToast } from "../../components/feedback/Toasts";
import { useLive3D } from "../../hooks/usePreferences";
import { userMessage } from "../../services/api/errors";
import type { Agent, AgentApproval } from "../../types/api";
import { formatDate, relativeTime } from "../../utils/format";
import { useAgentRuns, useAgents, useApprovals, useDecideApproval, useRunAgent } from "../insights/api";
import { AGENT_STATE_LABEL, AgentStateBadge } from "../insights/components";
import { useActivity } from "./api";
import { ActivityKind, describeActivity, HIDDEN_EVENTS } from "./describe";
import "./agent.css";

const AgentCoreScene = lazy(() => import("../../components/three/AgentCoreScene"));

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

function Core({ agents }: { agents: Agent[] | undefined }) {
  const live = useLive3D();
  const active = !!agents?.some((a) => a.lastRun);
  const waiting = agents?.reduce((n, a) => n + a.pendingApprovals, 0) ?? 0;
  const failed = agents?.filter((a) => a.state === "FAILED").length ?? 0;
  return (
    <div className="agent-status">
      <div className="agent-status__visual" aria-hidden="true">
        {live ? (
          <Suspense fallback={<OrbitMark size={64} />}>
            <AgentCoreScene online={active} />
          </Suspense>
        ) : (
          <div className="agent-status__fallback">
            <OrbitMark size={72} />
          </div>
        )}
      </div>
      <div className="agent-status__text">
        <p className="label">
          <span className={`agent-status__dot ${active ? "is-online" : ""}`} aria-hidden="true" /> Agents
        </p>
        <p className="display display-m">{!agents ? "Checking…" : waiting ? `${waiting} waiting for you` : failed ? `${failed} need attention` : active ? "Working for you" : "Ready"}</p>
        <p className="muted">
          Agents read your profile, resumes and the job catalog and report what they find. They act on their own only when the work is read-only — parsing, matching,
          analysis. Anything that changes your pipeline is proposed here first, and applications are only ever submitted by you, in Easy Apply.
        </p>
      </div>
    </div>
  );
}

function AgentCard({ agent }: { agent: Agent }) {
  const run = useRunAgent();
  const { notify } = useToast();
  const running = run.isPending;
  const state = running ? "RUNNING" : agent.state;
  return (
    <li className={`agent-card agent-card--${state.toLowerCase()}`} data-spotlight>
      <div className="agent-card__top">
        <h3 className="agent-card__name">{agent.name}</h3>
        <AgentStateBadge state={state} />
      </div>
      <p className="agent-card__purpose">{agent.purpose}</p>
      <p className="agent-card__result" aria-live="polite">
        {state === "RUNNING"
          ? "Running…"
          : agent.state === "FAILED"
            ? agent.lastRun?.error
            : agent.lastRun?.summary ?? (agent.waitingFor ? `Waiting for: ${agent.waitingFor}` : "Hasn't run yet.")}
      </p>
      <div className="agent-card__rights">
        <p className="label">On its own</p>
        <ul>
          {agent.autonomous.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        {agent.needsApproval.length > 0 && (
          <>
            <p className="label">Only with your approval</p>
            <ul>
              {agent.needsApproval.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="agent-card__foot">
        <span className="label">{agent.lastRun ? `${agent.lastRun.trigger === "AUTO" ? "Automatic" : "You ran it"} · ${relativeTime(agent.lastRun.startedAt)}` : "Never run"}</span>
        <Button
          size="s"
          variant="ghost"
          loading={running}
          disabled={!!agent.waitingFor}
          title={agent.waitingFor ? `Waiting for: ${agent.waitingFor}` : undefined}
          onClick={() =>
            void run
              .mutateAsync(agent.key)
              .then((r) => notify(r.status === "FAILED" ? `${agent.name} failed: ${r.error}` : `${agent.name}: ${AGENT_STATE_LABEL[r.status].toLowerCase()}.`, r.status === "FAILED" ? "error" : "info"))
              .catch((err) => notify(userMessage(err), "error"))
          }
        >
          Run now
        </Button>
      </div>
    </li>
  );
}

function ApprovalCard({ approval }: { approval: AgentApproval }) {
  const decide = useDecideApproval();
  const { notify } = useToast();
  const jobId = typeof approval.payload.jobId === "string" ? approval.payload.jobId : null;
  async function act(decision: "approve" | "reject") {
    try {
      const done = await decide.mutateAsync({ id: approval.id, decision });
      notify(decision === "approve" ? (done.result?.created === false ? "Already in your pipeline." : "Saved to your pipeline.") : "Declined. It won't be proposed again.");
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }
  return (
    <li className="approval" data-spotlight>
      <div className="approval__head">
        <p className="label signal">Proposed by the application agent · {relativeTime(approval.createdAt)}</p>
        <h3 className="approval__title">{approval.title}</h3>
      </div>
      <div className="approval__grid">
        <div>
          <p className="label">Why</p>
          <ul>
            {approval.why.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label">What approving does</p>
          <ul>
            {approval.what.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="label">Still needed to apply</p>
          {approval.needs.length ? (
            <ul>
              {approval.needs.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">Nothing — CareerOS has every answer.</p>
          )}
        </div>
      </div>
      <div className="approval__actions">
        {jobId && (
          <Link to={`/app/jobs/${jobId}`} viewTransition className="label label--paper">
            See the role →
          </Link>
        )}
        <Button variant="quiet" onClick={() => void act("reject")} loading={decide.isPending && decide.variables?.decision === "reject"}>
          Decline
        </Button>
        <Button variant="signal" onClick={() => void act("approve")} loading={decide.isPending && decide.variables?.decision === "approve"}>
          Approve
        </Button>
      </div>
    </li>
  );
}

export function AgentPage() {
  const agents = useAgents();
  const approvals = useApprovals();
  const runs = useAgentRuns(15);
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
        <p className="label">Agents & activity</p>
        <SplitHeadline text="Everything done on your behalf." accent={["behalf."]} className="display display-l" />
      </header>

      <Reveal>
        <Core agents={agents.data} />
      </Reveal>

      <section aria-labelledby="approvals-heading" className="stack" style={{ gap: 18 }}>
        <SectionRule id="approvals-heading" label="Waiting for your approval" meta={approvals.data ? String(approvals.data.length).padStart(2, "0") : undefined} />
        {approvals.isPending ? (
          <Skeleton lines={3} />
        ) : approvals.isError ? (
          <ErrorState message={userMessage(approvals.error)} onRetry={() => approvals.refetch()} />
        ) : approvals.data.length === 0 ? (
          <EmptyState title="Nothing waiting." body="When an agent proposes a change to your pipeline, it appears here with its reasons. Nothing happens until you approve it." />
        ) : (
          <ul className="approvals">
            {approvals.data.map((a) => (
              <ApprovalCard key={a.id} approval={a} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="agents-heading" className="stack" style={{ gap: 18 }}>
        <SectionRule id="agents-heading" label="Agents" meta={agents.data ? String(agents.data.length).padStart(2, "0") : undefined} />
        {agents.isPending ? (
          <Skeleton height={240} />
        ) : agents.isError ? (
          <ErrorState message={userMessage(agents.error)} onRetry={() => agents.refetch()} />
        ) : (
          <ul className="agent-cards">
            {agents.data.map((a) => (
              <AgentCard key={a.key} agent={a} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="runs-heading" className="stack" style={{ gap: 18 }}>
        <SectionRule id="runs-heading" label="Recent runs" />
        {runs.data && runs.data.length > 0 ? (
          <ol className="runs">
            {runs.data.map((r) => (
              <li key={r.id} className="runs__item">
                <time className="num runs__time" dateTime={r.startedAt}>
                  {relativeTime(r.startedAt)}
                </time>
                <AgentStateBadge state={r.status} />
                <span className="runs__text">
                  <strong>{agents.data?.find((a) => a.key === r.agent)?.name ?? r.agent}</strong> — {r.status === "FAILED" ? r.error : r.summary}
                </span>
                <span className="label">{r.trigger === "AUTO" ? "Automatic" : "By you"}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">No runs yet. Agents run when you open Control, or when you press Run now.</p>
        )}
      </section>

      <section aria-labelledby="trail-heading" className="stack" style={{ gap: 18 }}>
        <SectionRule id="trail-heading" label="Activity trail" meta={activity.data ? `${days.reduce((n, [, items]) => n + items.length, 0)} events` : undefined} />
        <div className="apps__chips" role="group" aria-label="Filter activity">
          {(
            [
              ["all", "All"],
              ["application", "Applications"],
              ["career", "Profile & resume"],
              ["agent", "Agents"],
              ["security", "Account & security"],
            ] as const
          ).map(([k, label]) => (
            <Chip key={k} pressed={filter === k} onToggle={() => setFilter(k)}>
              {label}
            </Chip>
          ))}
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
                      <span className="label trail__kind">{{ application: "Application", career: "Profile", agent: "Agent", security: "Account" }[d.kind]}</span>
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
