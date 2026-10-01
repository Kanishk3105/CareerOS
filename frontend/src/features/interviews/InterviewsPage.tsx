import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button, EmptyState, ErrorState, Field, Notice, SectionRule, Skeleton } from "../../components/ui/primitives";
import { Reveal, SplitHeadline } from "../../components/experience/motion";
import { ApiError, userMessage } from "../../services/api/errors";
import type { InterviewType, PrepSummary } from "../../types/api";
import { formatDateTime, STATUS_LABEL } from "../../utils/format";
import { useApplications } from "../applications/api";
import { countdown, TYPE_LABEL, useCreatePrep, useInterviewPreps } from "./api";
import "./interviews.css";

const TYPES = Object.keys(TYPE_LABEL) as InterviewType[];
/** Applications worth preparing for: submitted and still live. */
const PREPARABLE = new Set(["APPLIED", "SCREENING", "INTERVIEWING", "OFFER"]);

function NewPrepForm({ preselect }: { preselect: string | null }) {
  const apps = useApplications({ pageSize: 100, sort: "lastActivityAt" });
  const create = useCreatePrep();
  const navigate = useNavigate();
  const options = useMemo(() => (apps.data?.data ?? []).filter((a) => PREPARABLE.has(a.status)), [apps.data]);
  const [applicationId, setApplicationId] = useState(preselect ?? "");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [type, setType] = useState<InterviewType>("MIXED");
  const [when, setWhen] = useState("");
  const [error, setError] = useState<{ message: string; existing?: string } | null>(null);

  useEffect(() => {
    if (preselect) setApplicationId(preselect);
  }, [preselect]);

  const manual = applicationId === "";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const detail = await create.mutateAsync({
        ...(manual ? { company: company.trim(), role: role.trim() } : { applicationId }),
        interviewType: type,
        ...(when ? { interviewAt: new Date(when).toISOString() } : {}),
      });
      navigate(`/app/interviews/${detail.prep.id}`, { viewTransition: true });
    } catch (err) {
      const existing = err instanceof ApiError && typeof err.details?.existingPrepId === "string" ? err.details.existingPrepId : undefined;
      setError({ message: existing ? "You're already preparing for this interview." : userMessage(err), existing });
    }
  }

  return (
    <form className="prep-new" onSubmit={onSubmit} noValidate id="new">
      <Field label="Which interview?" hint={options.length ? "Linking an application uses its role, its posting's skills and its interview date." : "Applications you've submitted appear here."}>
        <select className="input" value={applicationId} onChange={(e) => setApplicationId(e.target.value)}>
          <option value="">Not in my applications — enter it below</option>
          {options.map((a) => (
            <option key={a.id} value={a.id}>
              {[a.jobTitle, a.companyName].filter(Boolean).join(" at ")} · {STATUS_LABEL[a.status]}
            </option>
          ))}
        </select>
      </Field>
      {manual && (
        <div className="app-form__grid">
          <Field label="Company" required>
            <input className="input" value={company} onChange={(e) => setCompany(e.target.value)} />
          </Field>
          <Field label="Role" required>
            <input className="input" value={role} onChange={(e) => setRole(e.target.value)} />
          </Field>
        </div>
      )}
      <div className="app-form__grid">
        <Field label="Kind of interview">
          <select className="input" value={type} onChange={(e) => setType(e.target.value as InterviewType)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="When" hint={manual ? "Optional" : "Optional — taken from the application's interview deadline if it has one."}>
          <input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
      </div>
      {error && (
        <Notice tone={error.existing ? "warn" : "error"}>
          {error.message} {error.existing && <Link to={`/app/interviews/${error.existing}`}>Open it</Link>}
        </Notice>
      )}
      <div>
        <Button type="submit" variant="signal" loading={create.isPending} disabled={manual && (!company.trim() || !role.trim())} data-cursor-label="Build">
          Build my preparation plan
        </Button>
      </div>
    </form>
  );
}

function PrepCard({ prep }: { prep: PrepSummary }) {
  const left = countdown(prep.interviewAt);
  return (
    <Link to={`/app/interviews/${prep.id}`} viewTransition className={`prep-card ${prep.status === "COMPLETED" ? "is-done" : ""}`} data-spotlight data-cursor-label="Practise">
      <span className="label">
        {prep.company} · {TYPE_LABEL[prep.interviewType]}
      </span>
      <span className="prep-card__role">{prep.role}</span>
      <span className="prep-card__when">
        {left ? (
          <>
            <span className="prep-card__left">{left}</span> <span className="muted">· {formatDateTime(prep.interviewAt)}</span>
          </>
        ) : (
          <span className="muted">No date set</span>
        )}
      </span>
      <span className="prep-card__ready">
        <span className="prep-card__segments" aria-hidden="true">
          {Array.from({ length: prep.readiness.total }, (_, i) => (
            <i key={i} className={i < prep.readiness.met ? "is-met" : ""} />
          ))}
        </span>
        <span className="label">
          {prep.readiness.met}/{prep.readiness.total} ready · {prep.questionsAnswered} answered{prep.status === "COMPLETED" ? " · completed" : ""}
        </span>
      </span>
    </Link>
  );
}

export function InterviewsPage() {
  const preps = useInterviewPreps();
  const [params] = useSearchParams();
  const preselect = params.get("applicationId");
  const active = (preps.data ?? []).filter((p) => p.status === "ACTIVE");
  const done = (preps.data ?? []).filter((p) => p.status === "COMPLETED");

  return (
    <div className="interviews">
      <header className="interviews__head">
        <p className="label">Interview preparation</p>
        <SplitHeadline text="Walk in prepared." accent={["prepared."]} className="display display-l" />
        <p className="lede">
          A practice plan built from the role, its posting and your own experience. Practise answers, run timed mock interviews, and see what's left to cover.
        </p>
      </header>

      <div className="interviews__cols">
        <section aria-labelledby="preps-heading" className="stack" style={{ gap: 18 }}>
          <SectionRule id="preps-heading" label="Upcoming" meta={preps.data ? String(active.length).padStart(2, "0") : undefined} />
          {preps.isPending ? (
            <Skeleton height={160} />
          ) : preps.isError ? (
            <ErrorState message={userMessage(preps.error)} onRetry={() => preps.refetch()} />
          ) : active.length === 0 ? (
            <EmptyState title="No interviews to prepare for yet." body="When an application reaches the interview stage, start a plan here — or add an interview that isn't in your applications." />
          ) : (
            <div className="prep-grid">
              {active.map((p, i) => (
                <Reveal key={p.id} delay={Math.min(i, 4) * 0.05}>
                  <PrepCard prep={p} />
                </Reveal>
              ))}
            </div>
          )}
          {done.length > 0 && (
            <>
              <SectionRule label="Completed" meta={String(done.length).padStart(2, "0")} as="h3" />
              <div className="prep-grid">
                {done.map((p) => (
                  <PrepCard key={p.id} prep={p} />
                ))}
              </div>
            </>
          )}
        </section>

        <section aria-labelledby="new-heading" className="stack interviews__new" style={{ gap: 18 }}>
          <SectionRule id="new-heading" label="Prepare for an interview" />
          <NewPrepForm preselect={preselect} />
          <p className="muted interviews__note">
            Questions come from CareerOS's question bank, your profile and the posting — each one says which. No AI is connected yet: feedback is a rule-based structure check, and you rate your own confidence.
          </p>
        </section>
      </div>
    </div>
  );
}

