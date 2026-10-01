import { useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Button, ButtonLink, EmptyState, ErrorState, LoadingBlock, Notice, OrbitMark } from "../../components/ui/primitives";
import { Magnetic } from "../../components/experience/motion";
import { useToast } from "../../components/feedback/Toasts";
import { ApiError, userMessage } from "../../services/api/errors";
import type { EasyApplyPreparation, PreparedQuestion, SubmitResult } from "../../types/api";
import { formatDate, formatDateTime } from "../../utils/format";
import { ScoreRing } from "../insights/components";
import { newAttemptKey, useEasyApply, useSubmitApplication } from "./api";
import "./apply.css";

type Step = "ready" | "answer" | "review";

const SOURCE_LABEL: Record<string, string> = { PROFILE: "From your profile", SAVED_ANSWER: "Saved answer", ACCOUNT: "Account email", ENTERED: "You entered" };

/** Keyed by job id (see routes): nothing typed for one posting can leak into another. */
export function EasyApplyRoute() {
  const { jobId = "" } = useParams();
  return <EasyApplyPage key={jobId} jobId={jobId} />;
}

export function EasyApplyPage({ jobId }: { jobId: string }) {
  const prep = useEasyApply(jobId);
  if (prep.isPending) return <LoadingBlock label="Preparing your application" />;
  if (prep.isError) {
    return prep.error instanceof ApiError && prep.error.kind === "not_found" ? (
      <EmptyState title="This role isn't in the catalog." body="It may have been removed." action={<Link to="/app/recommendations">Back to recommendations</Link>} />
    ) : (
      <ErrorState message={userMessage(prep.error)} onRetry={() => prep.refetch()} />
    );
  }
  return <Workspace prep={prep.data} />;
}

function QuestionInput({ q, value, onChange, invalid }: { q: PreparedQuestion; value: string; onChange: (v: string) => void; invalid: boolean }) {
  const id = `q-${q.key.replace(/[^a-z0-9]/gi, "-")}`;
  const hintId = q.helpText ? `${id}-hint` : undefined;
  const common = { id, "aria-describedby": hintId, "aria-invalid": invalid || undefined, "aria-required": q.required || undefined };
  if (q.type === "YES_NO" || (q.type === "SELECT" && (q.options?.length ?? 0) <= 3)) {
    return (
      <fieldset className="q-choice" aria-describedby={hintId} aria-invalid={invalid || undefined}>
        <legend className="q-label">
          {q.label}
          {q.required && <span aria-hidden="true"> *</span>}
        </legend>
        <div className="q-choice__options">
          {q.options?.map((o) => (
            <label key={o} className={`q-choice__option ${value === o ? "is-on" : ""}`}>
              <input type="radio" name={id} value={o} checked={value === o} onChange={() => onChange(o)} />
              {o}
            </label>
          ))}
        </div>
        {q.helpText && (
          <p id={hintId} className="field__hint">
            {q.helpText}
          </p>
        )}
      </fieldset>
    );
  }
  return (
    <div className="field">
      <label htmlFor={id} className="q-label">
        {q.label}
        {q.required && <span aria-hidden="true"> *</span>}
      </label>
      {q.type === "SELECT" ? (
        <select className="input" {...common} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {q.options?.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : q.type === "LONG_TEXT" ? (
        <textarea className="input" {...common} maxLength={4000} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          className="input"
          {...common}
          type={q.type === "URL" ? "url" : "text"}
          inputMode={q.type === "NUMBER" ? "decimal" : undefined}
          placeholder={q.type === "URL" ? "https://" : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {q.helpText && (
        <p id={hintId} className="field__hint">
          {q.helpText}
        </p>
      )}
    </div>
  );
}

function Stepper({ step, skipAnswer }: { step: Step | "done"; skipAnswer: boolean }) {
  const steps: Array<[Step | "done", string]> = [
    ["ready", "Ready"],
    ["answer", skipAnswer ? "Answers (none needed)" : "Answer"],
    ["review", "Review & confirm"],
    ["done", "Applied"],
  ];
  const index = steps.findIndex(([s]) => s === step);
  return (
    <ol className="stepper" aria-label="Application steps">
      {steps.map(([s, label], i) => (
        <li key={s} className={i < index ? "is-done" : i === index ? "is-current" : ""} aria-current={i === index ? "step" : undefined}>
          <span className="num stepper__n">{String(i + 1).padStart(2, "0")}</span>
          <span className="stepper__label">{label}</span>
        </li>
      ))}
    </ol>
  );
}

function Summary({ prep, toAnswer, toConfirm }: { prep: EasyApplyPreparation; toAnswer: number; toConfirm: number }) {
  const { job } = prep;
  return (
    <aside className="apply__summary" aria-label="Role you're applying to">
      <p className="label">Applying to exactly this posting</p>
      <p className="display apply__role">{job.title}</p>
      <p className="apply__company">{job.company}</p>
      <p className="label">
        {job.location} · <span className="num">ID {job.id}</span>
      </p>
      {prep.match && (
        <div className="apply__match">
          <ScoreRing score={prep.match.score} recommendation={prep.match.recommendation} size={56} />
          <span className="muted">Match score from your current profile</span>
        </div>
      )}
      <dl className="apply__counts">
        <div>
          <dt className="label">Known</dt>
          <dd className="num">{prep.readiness.known}</dd>
        </div>
        <div>
          <dt className="label">To confirm</dt>
          <dd className="num">{toConfirm}</dd>
        </div>
        <div>
          <dt className="label">To answer</dt>
          <dd className={`num ${toAnswer ? "signal" : ""}`}>{toAnswer}</dd>
        </div>
      </dl>
      <Link to={`/app/jobs/${job.id}`} viewTransition className="label label--paper">
        Role details →
      </Link>
    </aside>
  );
}

function Workspace({ prep }: { prep: EasyApplyPreparation }) {
  const submit = useSubmitApplication(prep.job.id);
  const { notify } = useToast();
  const attemptKey = useRef(newAttemptKey());
  const needsInput = prep.questions.filter((q) => q.status === "MISSING" || q.status === "OPTIONAL");
  const [step, setStep] = useState<Step>("ready");
  const [showAll, setShowAll] = useState(false);
  const [resumeId, setResumeId] = useState(prep.defaultResumeId ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries(prep.questions.map((q) => [q.key, q.answer ?? ""])));
  // Remember new reusable answers by default — but never sensitive ones (salary, legal, demographic) unless the user asks.
  const [remember, setRemember] = useState<Set<string>>(() => new Set(prep.questions.filter((q) => q.reusable && !q.sensitive && q.source === null && !q.key.startsWith("job:")).map((q) => q.key)));
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);

  const answered = (q: PreparedQuestion) => !!answers[q.key]?.trim();
  const missingRequired = prep.questions.filter((q) => q.required && !answered(q));
  const sensitiveAnswered = prep.questions.filter((q) => q.sensitive && answered(q));
  const blocked = prep.readiness.blockers.length > 0;

  if (prep.alreadySubmitted && prep.existingApplication && !result) {
    return (
      <div className="apply apply--single">
        <EmptyState
          title={`You've already applied to ${prep.job.company}.`}
          body="CareerOS won't send a second application for the same role."
          action={<ButtonLink to={`/app/applications/${prep.existingApplication.id}`}>Open the application</ButtonLink>}
        />
      </div>
    );
  }

  if (result) return <Confirmation prep={prep} result={result} />;

  const setAnswer = (key: string, value: string) => {
    setAnswers((a) => ({ ...a, [key]: value }));
    setInvalid((s) => {
      const next = new Set(s);
      next.delete(key);
      return next;
    });
    // A changed sensitive answer must be confirmed again.
    setConfirmed((s) => {
      const next = new Set(s);
      next.delete(key);
      return next;
    });
  };
  const toggle = (set: Set<string>, key: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  };

  function toReview() {
    if (missingRequired.length) {
      setInvalid(new Set(missingRequired.map((q) => q.key)));
      setProblem(`Answer ${missingRequired.length === 1 ? "this question" : `these ${missingRequired.length} questions`} to continue.`);
      setStep("answer");
      return;
    }
    setProblem(null);
    setStep("review");
  }

  async function send() {
    setProblem(null);
    const unconfirmed = sensitiveAnswered.filter((q) => !confirmed.has(q.key));
    if (unconfirmed.length) {
      setProblem("Confirm each sensitive answer before applying.");
      return;
    }
    try {
      const res = await submit.mutateAsync({
        resumeId,
        answers: Object.fromEntries(Object.entries(answers).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()])),
        remember: [...remember].filter((k) => answers[k]?.trim()),
        confirmedSensitive: [...confirmed],
        idempotencyKey: attemptKey.current,
      });
      setResult(res);
      notify(`Applied to ${res.application.companyName}.`);
    } catch (err) {
      if (err instanceof ApiError) {
        const details = err.details ?? {};
        if (err.kind === "conflict" && typeof details.existingApplicationId === "string") {
          setDuplicateOf(details.existingApplicationId);
          return;
        }
        const missing = Array.isArray(details.missing) ? (details.missing as string[]) : [];
        if (missing.length) {
          setInvalid(new Set(missing));
          setStep("answer");
        }
      }
      // Nothing was applied: say so, and keep everything the user entered.
      setProblem(`${userMessage(err)} Nothing was sent — your answers are still here.`);
    }
  }

  const questionsToShow = showAll ? prep.questions : needsInput;

  return (
    <div className="apply">
      <header className="apply__head">
        <nav aria-label="Breadcrumb" className="label">
          <Link to="/app/recommendations" viewTransition>
            Recommended
          </Link>{" "}
          /{" "}
          <Link to={`/app/jobs/${prep.job.id}`} viewTransition>
            {prep.job.company}
          </Link>{" "}
          / Easy Apply
        </nav>
        <h1 className="display display-l apply__title">
          Apply to {prep.job.title} <span className="muted">at {prep.job.company}</span>
        </h1>
        <Stepper step={step} skipAnswer={needsInput.length === 0} />
      </header>

      <div className="apply__cols">
        <div className="apply__main">
          {duplicateOf && (
            <Notice tone="warn">
              You already have an application for this role. <Link to={`/app/applications/${duplicateOf}`}>Open it</Link> — nothing new was sent.
            </Notice>
          )}

          {step === "ready" && (
            <section className="apply__panel" aria-labelledby="ready-heading">
              <h2 id="ready-heading" className="apply__h2">
                What CareerOS will send
              </h2>
              <ul className="apply__facts">
                {(
                  [
                    ["Name", prep.applicant.name],
                    ["Email", prep.applicant.email],
                    ["Phone", prep.applicant.phone],
                    ["Location", prep.applicant.location],
                  ] as const
                ).map(([label, f]) => (
                  <li key={label} className={f.value ? "is-met" : ""}>
                    <span className="apply__tick" aria-hidden="true">
                      {f.value ? "✓" : "○"}
                    </span>
                    <span className="label">{label}</span>
                    <span className="apply__fact-value">{f.value ?? <span className="muted">Not on your profile</span>}</span>
                    <span className="label">{f.source ? SOURCE_LABEL[f.source] : <Link to="/app/profile#contact">Add →</Link>}</span>
                  </li>
                ))}
                {Object.entries(prep.applicant.links).map(([k, v]) => (
                  <li key={k} className="is-met">
                    <span className="apply__tick" aria-hidden="true">
                      ✓
                    </span>
                    <span className="label">{k}</span>
                    <span className="apply__fact-value">{v}</span>
                    <span className="label">From your profile</span>
                  </li>
                ))}
              </ul>

              <fieldset className="apply__resumes">
                <legend className="label label--paper">Resume</legend>
                {prep.resumes.length === 0 ? (
                  <p className="muted">
                    No resume yet. <Link to="/app/profile#resume">Upload one</Link> — every application attaches it.
                  </p>
                ) : (
                  prep.resumes.map((r) => (
                    <label key={r.id} className={`apply__resume ${resumeId === r.id ? "is-on" : ""}`}>
                      <input type="radio" name="resume" value={r.id} checked={resumeId === r.id} onChange={() => setResumeId(r.id)} />
                      <span>
                        <span className="apply__resume-label">{r.label}</span>
                        <span className="label">
                          {r.fileName}
                          {r.isPrimary && " · primary"} · updated {formatDate(r.updatedAt)}
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </fieldset>

              <p className="apply__qsummary">
                <strong className="num">{prep.questions.length}</strong> question{prep.questions.length === 1 ? "" : "s"} on this application —{" "}
                {prep.readiness.known + prep.readiness.toConfirm} answered from your profile and saved answers
                {prep.readiness.toAnswer > 0 ? `, ${prep.readiness.toAnswer} still need you` : ""}
                {prep.readiness.toConfirm > 0 ? `, ${prep.readiness.toConfirm} to confirm at the end` : ""}.
              </p>

              {blocked && (
                <Notice tone="warn">
                  <ul className="apply__blockers">
                    {prep.readiness.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                  <Link to="/app/profile">Complete your profile</Link>
                </Notice>
              )}
              <div className="apply__actions">
                <Magnetic>
                  <Button variant="signal" size="l" disabled={blocked || !resumeId} onClick={() => (needsInput.length ? setStep("answer") : toReview())} data-cursor-label="Next">
                    {needsInput.length ? `Answer ${prep.readiness.toAnswer || needsInput.length} question${(prep.readiness.toAnswer || needsInput.length) === 1 ? "" : "s"}` : "Review application"}
                  </Button>
                </Magnetic>
              </div>
            </section>
          )}

          {step === "answer" && (
            <section className="apply__panel" aria-labelledby="answer-heading">
              <h2 id="answer-heading" className="apply__h2">
                {needsInput.length ? "Only what CareerOS doesn't know yet" : "Your answers"}
              </h2>
              {problem && <Notice tone="error">{problem}</Notice>}
              {questionsToShow.length === 0 && <p className="muted">Nothing to answer — CareerOS already knows everything this application asks.</p>}
              <ul className="apply__questions">
                {questionsToShow.map((q) => (
                  <li key={q.key} className={`apply__question ${invalid.has(q.key) ? "is-invalid" : ""}`}>
                    <QuestionInput q={q} value={answers[q.key] ?? ""} onChange={(v) => setAnswer(q.key, v)} invalid={invalid.has(q.key)} />
                    <div className="apply__qmeta">
                      {q.source && <span className="label">{SOURCE_LABEL[q.source]}</span>}
                      {q.sensitive && <span className="label signal">You'll confirm this before sending</span>}
                      {q.reusable && !q.key.startsWith("job:") && q.source !== "PROFILE" && (
                        <label className="check check--small">
                          <input type="checkbox" checked={remember.has(q.key)} onChange={(e) => setRemember((s) => toggle(s, q.key, e.target.checked))} /> Remember for future applications
                        </label>
                      )}
                      {q.key.startsWith("job:") && <span className="label">Specific to {prep.job.company} — never reused</span>}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="apply__actions">
                <Button variant="quiet" onClick={() => setStep("ready")}>
                  ← Back
                </Button>
                {needsInput.length < prep.questions.length && (
                  <Button variant="ghost" size="s" onClick={() => setShowAll((s) => !s)}>
                    {showAll ? "Only what's needed" : `Edit all ${prep.questions.length} answers`}
                  </Button>
                )}
                <Button variant="signal" size="l" onClick={toReview} data-cursor-label="Review">
                  Review application
                </Button>
              </div>
            </section>
          )}

          {step === "review" && (
            <section className="apply__panel" aria-labelledby="review-heading">
              <h2 id="review-heading" className="apply__h2">
                Final review
              </h2>
              <p className="muted">This is everything that will be sent to {prep.job.company}. Nothing is sent until you confirm.</p>
              <dl className="apply__review">
                <div>
                  <dt className="label">Applicant</dt>
                  <dd>
                    {[prep.applicant.name.value, prep.applicant.email.value, prep.applicant.phone.value, prep.applicant.location.value].filter(Boolean).join(" · ")}
                  </dd>
                </div>
                <div>
                  <dt className="label">Resume</dt>
                  <dd>{prep.resumes.find((r) => r.id === resumeId)?.label ?? "—"}</dd>
                </div>
                {prep.questions
                  .filter((q) => answered(q))
                  .map((q) => {
                    const edited = answers[q.key]!.trim() !== (q.answer ?? "");
                    return (
                      <div key={q.key} className={q.sensitive ? "is-sensitive" : ""}>
                        <dt className="label">{q.label}</dt>
                        <dd>
                          <span className="apply__answer">{answers[q.key]}</span>
                          <span className="label apply__source">{edited || !q.source ? "You entered" : SOURCE_LABEL[q.source]}</span>
                          {q.sensitive && (
                            <label className={`check check--confirm ${confirmed.has(q.key) ? "is-on" : ""}`}>
                              <input type="checkbox" checked={confirmed.has(q.key)} onChange={(e) => setConfirmed((s) => toggle(s, q.key, e.target.checked))} />
                              I confirm this answer is accurate
                            </label>
                          )}
                        </dd>
                      </div>
                    );
                  })}
              </dl>
              {prep.questions.some((q) => !answered(q)) && (
                <p className="muted apply__skipped">
                  Left blank (optional): {prep.questions.filter((q) => !answered(q)).map((q) => q.label).join("; ")}
                </p>
              )}
              <Notice tone="info">
                Delivery: this posting lives in the CareerOS job catalog, which receives the application directly.
                {prep.channel.developmentData && " It's development data — no real employer receives it."}
              </Notice>
              {problem && <Notice tone="error">{problem}</Notice>}
              <div className="apply__actions">
                <Button variant="quiet" onClick={() => setStep(needsInput.length ? "answer" : "ready")}>
                  ← Change answers
                </Button>
                <Magnetic>
                  <Button
                    variant="signal"
                    size="l"
                    onClick={() => void send()}
                    loading={submit.isPending}
                    disabled={sensitiveAnswered.some((q) => !confirmed.has(q.key))}
                    data-cursor-label="Apply"
                  >
                    Confirm & apply
                  </Button>
                </Magnetic>
              </div>
            </section>
          )}
        </div>
        <Summary prep={prep} toAnswer={missingRequired.length} toConfirm={sensitiveAnswered.filter((q) => !confirmed.has(q.key)).length} />
      </div>
    </div>
  );
}

function Confirmation({ prep, result }: { prep: EasyApplyPreparation; result: SubmitResult }) {
  const { application, submission } = result;
  return (
    <div className="apply apply--single">
      <section className="confirm" aria-labelledby="confirm-heading">
        <div className="confirm__mark" aria-hidden="true">
          <OrbitMark size={44} />
        </div>
        <p className="label signal">Application submitted · recorded in CareerOS</p>
        <h1 id="confirm-heading" className="display display-l" tabIndex={-1}>
          You applied to {application.companyName}.
        </h1>
        <dl className="confirm__facts">
          <div>
            <dt className="label">Role</dt>
            <dd>{application.jobTitle}</dd>
          </div>
          <div>
            <dt className="label">Company</dt>
            <dd>{application.companyName}</dd>
          </div>
          <div>
            <dt className="label">Applied</dt>
            <dd>{formatDateTime(application.appliedAt)}</dd>
          </div>
          <div>
            <dt className="label">Resume</dt>
            <dd>{submission.snapshot.resume.label}</dd>
          </div>
          <div>
            <dt className="label">Source</dt>
            <dd>{application.source}</dd>
          </div>
          <div>
            <dt className="label">Answers sent</dt>
            <dd>{submission.snapshot.answers.length}</dd>
          </div>
        </dl>
        {result.savedAnswers.length > 0 && (
          <p className="muted">
            Saved {result.savedAnswers.length} answer{result.savedAnswers.length === 1 ? "" : "s"} for next time — you won't be asked again.
          </p>
        )}
        {prep.channel.developmentData && <p className="label">Development catalog posting — no real employer receives it.</p>}
        <div className="confirm__next">
          <p className="label">Next</p>
          <p>If nothing happens within 10 days, CareerOS will suggest a follow-up on your Control page.</p>
        </div>
        <div className="row wrap">
          <ButtonLink to={`/app/applications/${application.id}`} variant="signal" cursorLabel="Open">
            Open application
          </ButtonLink>
          <ButtonLink to="/app/recommendations" variant="ghost">
            More roles that fit
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
