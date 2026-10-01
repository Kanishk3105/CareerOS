import { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, Dialog, EmptyState, ErrorState, Field, LoadingBlock, Notice, SectionRule } from "../../components/ui/primitives";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { useToast } from "../../components/feedback/Toasts";
import { ApiError, userMessage } from "../../services/api/errors";
import type { ActivityType, ApplicationDetail, ApplicationStatus, DeadlineType, JobApplication } from "../../types/api";
import {
  ACTIVITY_LABEL,
  DEADLINE_LABEL,
  formatDate,
  formatDateTime,
  humanize,
  pad2,
  PRIORITY_LABEL,
  relativeTime,
  STATUS_LABEL,
} from "../../utils/format";
import {
  useAddActivity,
  useAddDeadline,
  useApplication,
  useChangeStatus,
  useDeleteApplication,
  useUpdateApplication,
  useUpdateDeadline,
} from "./api";
import { parseTags } from "./NewApplicationDialog";
import { useSubmissions } from "../apply/api";
import { countdown, useInterviewPreps } from "../interviews/api";

/** Interview preparation for this application (SRS-006 §32): the plan if there is one, or a way to start it. */
function InterviewPrepLink({ applicationId, status }: { applicationId: string; status: string }) {
  const preps = useInterviewPreps();
  const prep = preps.data?.find((p) => p.applicationId === applicationId && p.status === "ACTIVE");
  if (!prep && !["SCREENING", "INTERVIEWING", "OFFER"].includes(status)) return null;
  return (
    <section aria-labelledby="prep-heading" className="stack" style={{ gap: 14 }}>
      <SectionRule id="prep-heading" label="Interview preparation" />
      {prep ? (
        <p>
          <Link to={`/app/interviews/${prep.id}`} viewTransition data-cursor-label="Practise">
            {prep.readiness.met} of {prep.readiness.total} preparation checks done
            {prep.interviewAt ? ` · interview ${countdown(prep.interviewAt)?.toLowerCase()}` : ""} — keep practising →
          </Link>
        </p>
      ) : (
        <p>
          <Link to={`/app/interviews/new?applicationId=${applicationId}`} viewTransition data-cursor-label="Prepare">
            Build a practice plan from this role and your profile →
          </Link>
        </p>
      )}
    </section>
  );
}
import "./applications.css";

/** What Easy Apply actually sent, from the stored submission snapshot. */
function SubmissionRecord({ applicationId }: { applicationId: string }) {
  const subs = useSubmissions(applicationId);
  const latest = subs.data?.at(-1);
  if (!latest) return null;
  const s = latest.snapshot;
  return (
    <section aria-labelledby="sent-heading" className="stack" style={{ gap: 16 }}>
      <SectionRule id="sent-heading" label="Sent with Easy Apply" meta={formatDate(latest.createdAt)} />
      <dl className="sent">
        <div>
          <dt className="label">Applicant</dt>
          <dd>{[s.applicant.name, s.applicant.email, s.applicant.phone, s.applicant.location].filter(Boolean).join(" · ")}</dd>
        </div>
        <div>
          <dt className="label">Resume</dt>
          <dd>
            {s.resume.label} <span className="muted">({s.resume.fileName})</span>
          </dd>
        </div>
        {s.answers.map((a) => (
          <div key={a.key}>
            <dt className="label">{a.label}</dt>
            <dd>{a.answer}</dd>
          </div>
        ))}
      </dl>
      <p className="label">
        Posting {s.job.id} · {s.job.title} at {s.job.company}
      </p>
    </section>
  );
}

const MAIN_PATH: ApplicationStatus[] = ["PLANNED", "APPLIED", "SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED"];
const ENDINGS: ApplicationStatus[] = ["REJECTED", "WITHDRAWN", "ARCHIVED"];

/** A local calendar date (from <input type=date>) at local noon, so no timezone can shift the day. */
function localDateToIso(date: string): string {
  return new Date(`${date}T12:00:00`).toISOString();
}

function LifecycleTrack({ detail }: { detail: ApplicationDetail }) {
  const reached = new Set(detail.statusHistory.map((h) => h.toStatus));
  if (reached.has("DRAFT")) reached.add("PLANNED");
  const current = detail.application.status === "ARCHIVED" ? detail.application.archivedFromStatus : detail.application.status;
  const ended = current === "REJECTED" || current === "WITHDRAWN";

  return (
    <ol className="track" aria-label="Application lifecycle">
      {MAIN_PATH.map((s, i) => {
        const isCurrent = current === s || (s === "PLANNED" && current === "DRAFT");
        const done = reached.has(s) && !isCurrent;
        return (
          <li key={s} className={`track__step ${done ? "is-done" : ""} ${isCurrent ? "is-current" : ""}`} aria-current={isCurrent ? "step" : undefined}>
            <span className="track__node" aria-hidden="true" />
            <span className="num track__index" aria-hidden="true">
              {pad2(i + 1)}
            </span>
            <span className="track__label">{s === "PLANNED" && current === "DRAFT" ? "Draft" : STATUS_LABEL[s]}</span>
            <span className="visually-hidden">{isCurrent ? " (current)" : done ? " (reached)" : ""}</span>
          </li>
        );
      })}
      {ended && current && (
        <li className="track__step is-ended" aria-current="step">
          <span className="track__node" aria-hidden="true" />
          <span className="num track__index" aria-hidden="true">
            ×
          </span>
          <span className="track__label">{STATUS_LABEL[current]}</span>
        </li>
      )}
    </ol>
  );
}

function StatusMoves({ detail }: { detail: ApplicationDetail }) {
  const change = useChangeStatus(detail.application.id);
  const { notify } = useToast();
  const [target, setTarget] = useState<ApplicationStatus | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const moves = detail.allowedNextStatuses;
  if (moves.length === 0) return null;
  const forward = moves.filter((s) => !ENDINGS.includes(s));
  const endings = moves.filter((s) => ENDINGS.includes(s));

  async function confirm(e: FormEvent) {
    e.preventDefault();
    if (!target) return;
    setError(null);
    try {
      await change.mutateAsync({ status: target, note: note.trim() || undefined, version: detail.application.version });
      notify(`Moved to ${STATUS_LABEL[target]}.`);
      setTarget(null);
      setNote("");
    } catch (err) {
      setError(
        err instanceof ApiError && err.kind === "conflict"
          ? "This application was changed elsewhere. It has been reloaded — check it and try again."
          : userMessage(err)
      );
    }
  }

  const restoring = detail.application.status === "ARCHIVED";

  return (
    <div className="moves">
      <p className="label">{restoring ? "Archived — restore to continue" : "Move to"}</p>
      <div className="row wrap">
        {forward.map((s) => (
          <Button key={s} variant={restoring ? "primary" : "ghost"} size="s" onClick={() => setTarget(s)}>
            {restoring ? `Restore to ${STATUS_LABEL[s]}` : STATUS_LABEL[s]}
          </Button>
        ))}
        {endings.map((s) => (
          <Button key={s} variant={s === "ARCHIVED" ? "quiet" : "danger"} size="s" onClick={() => setTarget(s)}>
            {s === "ARCHIVED" ? "Archive" : s === "WITHDRAWN" ? "Withdraw" : "Mark rejected"}
          </Button>
        ))}
      </div>
      <Dialog open={target !== null} onClose={() => setTarget(null)} title={target ? `Move to ${STATUS_LABEL[target]}?` : ""}>
        <form className="stack" style={{ gap: 18 }} onSubmit={confirm}>
          {target && ENDINGS.includes(target) && target !== "ARCHIVED" && (
            <Notice tone="warn">This records an outcome. Afterwards the application can only be archived.</Notice>
          )}
          <Field label="Note (optional)" hint="Saved with this change in the history.">
            <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="app-form__actions">
            <Button type="button" variant="quiet" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant={target && ENDINGS.includes(target) && target !== "ARCHIVED" ? "danger" : "signal"} loading={change.isPending}>
              Confirm
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

type TimelineEntry =
  | { kind: "status"; at: string; id: string; from: ApplicationStatus | null; to: ApplicationStatus; note: string | null }
  | { kind: "activity"; at: string; id: string; type: ActivityType; notes: string | null; contactName: string | null };

function Timeline({ detail }: { detail: ApplicationDetail }) {
  const entries = useMemo<TimelineEntry[]>(() => {
    const all: TimelineEntry[] = [
      ...detail.statusHistory.map((h) => ({ kind: "status" as const, at: h.changedAt, id: h.id, from: h.fromStatus, to: h.toStatus, note: h.note })),
      ...detail.activities.map((a) => ({ kind: "activity" as const, at: a.occurredAt, id: a.id, type: a.type, notes: a.notes, contactName: a.contactName })),
    ];
    return all.sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
  }, [detail]);

  return (
    <ol className="timeline">
      {entries.map((e) => (
        <li key={`${e.kind}-${e.id}`} className={`timeline__item timeline__item--${e.kind}`}>
          <time className="num timeline__when" dateTime={e.at}>
            {formatDate(e.at)}
          </time>
          <span className="timeline__node" aria-hidden="true" />
          <div className="timeline__body">
            {e.kind === "status" ? (
              <p>
                {e.from ? (
                  <>
                    Moved from {STATUS_LABEL[e.from]} to <strong>{STATUS_LABEL[e.to]}</strong>
                  </>
                ) : (
                  <>
                    Started tracking as <strong>{STATUS_LABEL[e.to]}</strong>
                  </>
                )}
              </p>
            ) : (
              <p>
                <strong>{ACTIVITY_LABEL[e.type]}</strong>
                {e.contactName && <span className="muted"> · {e.contactName}</span>}
              </p>
            )}
            {(e.kind === "status" ? e.note : e.notes) && <p className="muted timeline__note">{e.kind === "status" ? e.note : e.notes}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function ActivityForm({ applicationId }: { applicationId: string }) {
  const add = useAddActivity(applicationId);
  const { notify } = useToast();
  const [type, setType] = useState<ActivityType>("RECRUITER_CONTACTED");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await add.mutateAsync({ type, occurredAt: date ? localDateToIso(date) : undefined, notes: notes.trim() || undefined });
      notify("Activity logged.");
      setNotes("");
      setDate("");
    } catch (err) {
      setError(userMessage(err));
    }
  }

  return (
    <form className="inline-form" onSubmit={onSubmit}>
      <Field label="What happened">
        <select className="input" value={type} onChange={(e) => setType(e.target.value as ActivityType)}>
          {(Object.keys(ACTIVITY_LABEL) as ActivityType[]).map((t) => (
            <option key={t} value={t}>
              {ACTIVITY_LABEL[t]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="When" hint="Leave empty for today.">
        <input className="input" type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="Notes" className="inline-form__wide">
        <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="ghost" size="s" loading={add.isPending}>
        Log activity
      </Button>
    </form>
  );
}

function Deadlines({ detail, readOnly }: { detail: ApplicationDetail; readOnly: boolean }) {
  const add = useAddDeadline(detail.application.id);
  const update = useUpdateDeadline(detail.application.id);
  const { notify } = useToast();
  const [type, setType] = useState<DeadlineType>("FOLLOW_UP");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await add.mutateAsync({ type, dueAt: new Date(dueAt).toISOString() });
      notify(res.meta.created ? "Deadline added." : "That deadline already exists.", res.meta.created ? "ok" : "info");
      setDueAt("");
    } catch (err) {
      setError(userMessage(err));
    }
  }

  // Ticking a deadline is low-risk and reversible, so the box reflects the
  // click immediately and rolls back if the save fails (ARCH-002 §27).
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  async function toggle(deadlineId: string, completed: boolean, deadlineType: DeadlineType) {
    setOptimistic((o) => ({ ...o, [deadlineId]: completed }));
    try {
      await update.mutateAsync({ deadlineId, completed });
      if (completed) notify(deadlineType === "FOLLOW_UP" ? "Follow-up done — logged in the timeline." : "Marked complete.");
    } catch (err) {
      notify(userMessage(err), "error");
    } finally {
      setOptimistic(({ [deadlineId]: _settled, ...rest }) => rest);
    }
  }

  return (
    <div className="stack" style={{ gap: 18 }}>
      {detail.deadlines.length === 0 ? (
        <p className="muted">No deadlines yet.</p>
      ) : (
        <ul className="deadlines">
          {detail.deadlines.map((d) => (
            <li key={d.id} className={`deadline deadline--${d.state.toLowerCase()}`}>
              <label className="deadline__check">
                <input
                  type="checkbox"
                  checked={optimistic[d.id] ?? d.state === "COMPLETED"}
                  disabled={readOnly || d.id in optimistic}
                  onChange={(e) => void toggle(d.id, e.target.checked, d.type)}
                />
                <span className="visually-hidden">
                  Mark {DEADLINE_LABEL[d.type]} deadline {d.state === "COMPLETED" ? "not done" : "done"}
                </span>
              </label>
              <span className="deadline__what">{DEADLINE_LABEL[d.type]}</span>
              <time className="num deadline__when" dateTime={d.dueAt} title={formatDateTime(d.dueAt)}>
                {d.state === "COMPLETED" ? formatDate(d.dueAt) : relativeTime(d.dueAt)}
              </time>
              <span className={`label deadline__state ${d.state === "OVERDUE" ? "flare" : d.state === "COMPLETED" ? "" : "signal"}`}>{humanize(d.state)}</span>
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <form className="inline-form" onSubmit={onAdd}>
          <Field label="Deadline">
            <select className="input" value={type} onChange={(e) => setType(e.target.value as DeadlineType)}>
              {(Object.keys(DEADLINE_LABEL) as DeadlineType[]).map((t) => (
                <option key={t} value={t}>
                  {DEADLINE_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Due">
            <input className="input" type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" variant="ghost" size="s" loading={add.isPending} disabled={!dueAt}>
            Add deadline
          </Button>
        </form>
      )}
    </div>
  );
}

function EditDialog({ app, open, onClose }: { app: JobApplication; open: boolean; onClose: () => void }) {
  const update = useUpdateApplication(app.id);
  const { notify } = useToast();
  const [form, setForm] = useState(() => ({
    companyName: app.companyName ?? "",
    jobTitle: app.jobTitle ?? "",
    jobLocation: app.jobLocation ?? "",
    jobUrl: app.jobUrl ?? "",
    priority: app.priority,
    workArrangement: app.workArrangement ?? "",
    tags: app.tags.join(", "),
    notes: app.notes ?? "",
  }));
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await update.mutateAsync({
        companyName: form.companyName || null,
        jobTitle: form.jobTitle || null,
        jobLocation: form.jobLocation || null,
        jobUrl: form.jobUrl || null,
        priority: form.priority,
        workArrangement: form.workArrangement || null,
        tags: parseTags(form.tags),
        notes: form.notes || null,
        version: app.version,
      });
      notify("Saved.");
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError && err.kind === "conflict"
          ? "Someone (maybe you, in another tab) changed this application. Close this dialog to see the latest version, then edit again."
          : userMessage(err)
      );
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Edit details" wide>
      <form className="app-form" onSubmit={onSubmit} noValidate>
        <div className="app-form__grid">
          <Field label="Company">
            <input className="input" value={form.companyName} onChange={set("companyName")} />
          </Field>
          <Field label="Job title">
            <input className="input" value={form.jobTitle} onChange={set("jobTitle")} />
          </Field>
          <Field label="Priority">
            <select className="input" value={form.priority} onChange={set("priority")}>
              {Object.entries(PRIORITY_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Work arrangement">
            <select className="input" value={form.workArrangement} onChange={set("workArrangement")}>
              <option value="">Not specified</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ONSITE">On-site</option>
            </select>
          </Field>
          <Field label="Location">
            <input className="input" value={form.jobLocation} onChange={set("jobLocation")} />
          </Field>
          <Field label="Job posting URL">
            <input className="input" type="url" value={form.jobUrl} onChange={set("jobUrl")} />
          </Field>
          <Field label="Tags" hint="Comma separated" className="app-form__wide">
            <input className="input" value={form.tags} onChange={set("tags")} />
          </Field>
          <Field label="Private notes" className="app-form__wide">
            <textarea className="input" value={form.notes} onChange={set("notes")} />
          </Field>
        </div>
        {error && <Notice tone="error">{error}</Notice>}
        <div className="app-form__actions">
          <Button type="button" variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="signal" loading={update.isPending}>
            Save changes
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteButton({ app }: { app: JobApplication }) {
  const del = useDeleteApplication(app.id);
  const navigate = useNavigate();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);

  async function confirm() {
    try {
      await del.mutateAsync();
      notify("Application deleted.");
      navigate("/app/applications", { replace: true, viewTransition: true });
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  return (
    <>
      <Button variant="danger" size="s" onClick={() => setOpen(true)}>
        Delete
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete this application?">
        <div className="stack" style={{ gap: 20 }}>
          <p className="muted">
            {app.companyName ?? app.jobTitle} will disappear from your lists, dashboard and analytics. If you just want it out of the way, archive it
            instead.
          </p>
          <div className="app-form__actions">
            <Button variant="quiet" onClick={() => setOpen(false)}>
              Keep it
            </Button>
            <Button variant="danger" loading={del.isPending} onClick={() => void confirm()}>
              Delete application
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

/** Keyed by id so forms and dialogs never carry one application's state into another (see JobDetailRoute). */
export function ApplicationDetailRoute() {
  const { applicationId = "" } = useParams();
  return <ApplicationDetailPage key={applicationId} applicationId={applicationId} />;
}

export function ApplicationDetailPage({ applicationId }: { applicationId: string }) {
  const query = useApplication(applicationId);
  const [editing, setEditing] = useState(false);

  if (query.isPending) return <LoadingBlock label="Loading application" />;
  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.kind === "not_found";
    return notFound ? (
      <EmptyState title="This application isn't here." body="It may have been deleted." action={<Link to="/app/applications">Back to applications</Link>} />
    ) : (
      <ErrorState message={userMessage(query.error)} onRetry={() => query.refetch()} />
    );
  }

  const detail = query.data;
  const app = detail.application;
  const archived = app.status === "ARCHIVED";
  const facts: Array<[string, string]> = [
    ["Priority", PRIORITY_LABEL[app.priority]],
    ["Applied", formatDate(app.appliedAt)],
    ["Where", [app.jobLocation, app.workArrangement && humanize(app.workArrangement)].filter(Boolean).join(" · ") || "—"],
    ["Source", app.origin === "MANUAL" ? app.source ?? "Added manually" : humanize(app.origin)],
    ["Last activity", relativeTime(app.lastActivityAt)],
  ];

  return (
    <article className="detail">
      <nav aria-label="Breadcrumb" className="label">
        <Link to="/app/applications" viewTransition>
          Applications
        </Link>{" "}
        / {app.companyName ?? "Application"}
      </nav>

      <header className="detail__head">
        <div className="detail__title-block">
          <p className="label label--paper">{app.companyName ?? "—"}</p>
          <h1 className="display display-l">{app.jobTitle ?? "Untitled role"}</h1>
          <div className="row wrap" style={{ gap: 18 }}>
            <StatusBadge status={app.status} />
            {app.jobUrl && (
              <a href={app.jobUrl} target="_blank" rel="noopener noreferrer" className="label label--paper">
                View posting ↗
              </a>
            )}
          </div>
        </div>
        <div className="row wrap detail__tools">
          {!archived && (
            <Button variant="ghost" size="s" onClick={() => setEditing(true)}>
              Edit details
            </Button>
          )}
          <DeleteButton app={app} />
        </div>
      </header>

      <LifecycleTrack detail={detail} />
      <StatusMoves detail={detail} />

      <dl className="detail__facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="label">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="detail__cols">
        <section aria-labelledby="timeline-heading" className="stack" style={{ gap: 20 }}>
          <SectionRule id="timeline-heading" label="Timeline" meta={pad2(detail.statusHistory.length + detail.activities.length)} />
          {!archived && <ActivityForm applicationId={app.id} />}
          <Timeline detail={detail} />
        </section>
        <div className="stack" style={{ gap: 48 }}>
          <section aria-labelledby="deadlines-heading" className="stack" style={{ gap: 20 }}>
            <SectionRule id="deadlines-heading" label="Deadlines & follow-ups" />
            <Deadlines detail={detail} readOnly={archived} />
          </section>
          <InterviewPrepLink applicationId={app.id} status={app.status} />
          {app.source === "CareerOS Easy Apply" && <SubmissionRecord applicationId={app.id} />}
          {(app.tags.length > 0 || app.notes || app.contacts.length > 0) && (
            <section aria-labelledby="notes-heading" className="stack" style={{ gap: 20 }}>
              <SectionRule id="notes-heading" label="Notes & contacts" />
              {app.tags.length > 0 && (
                <ul className="apps__tags" aria-label="Tags">
                  {app.tags.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              )}
              {app.notes && <p className="detail__notes">{app.notes}</p>}
              {app.contacts.map((c) => (
                <p key={c.name}>
                  <strong>{c.name}</strong>
                  {c.role && <span className="muted"> · {c.role}</span>}
                  {c.email && (
                    <>
                      {" "}
                      · <a href={`mailto:${c.email}`}>{c.email}</a>
                    </>
                  )}
                </p>
              ))}
            </section>
          )}
        </div>
      </div>

      {editing && <EditDialog app={app} open={editing} onClose={() => setEditing(false)} />}
    </article>
  );
}
