import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button, Dialog, EmptyState, ErrorState, Field, LoadingBlock, Notice, SectionRule } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { useReducedMotion } from "../../hooks/usePreferences";
import { ApiError, userMessage } from "../../services/api/errors";
import type { InterviewType, MockInterview, PracticeAttempt, PrepDetail, PrepQuestion, PrepTopicProgress } from "../../types/api";
import { formatDateTime, relativeTime, STATUS_LABEL } from "../../utils/format";
import { ReadinessMeter } from "../insights/components";
import {
  countdown,
  SOURCE_LABEL,
  toLocalInput,
  TYPE_LABEL,
  useAddQuestion,
  useCompleteMock,
  useDeletePrep,
  useHideQuestion,
  useInterviewPrep,
  usePractise,
  useRateAttempt,
  useStartMock,
  useUpdatePrep,
} from "./api";
import "./interviews.css";

const CONFIDENCE = ["Not ready", "Shaky", "Okay", "Good", "Ready"];

/** Keyed by id so practice state never carries from one preparation to another. */
export function InterviewPrepRoute() {
  const { prepId = "" } = useParams();
  return <InterviewPrepPage key={prepId} prepId={prepId} />;
}

function useStopwatch(running: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const started = Date.now() - seconds * 1000;
    const t = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return [seconds, setSeconds] as const;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.abs(s) % 60).padStart(2, "0")}`;

function Feedback({ attempt }: { attempt: PracticeAttempt }) {
  return (
    <div className="feedback" aria-live="polite">
      <p className="label">
        Structure check · {attempt.feedback.words} words · about {mmss(attempt.feedback.estimatedSeconds)} spoken
      </p>
      <ul className="feedback__checks">
        {attempt.feedback.checks.map((c) => (
          <li key={c.key} className={`feedback__check feedback__check--${c.status.toLowerCase()}`}>
            <span className="feedback__mark" aria-hidden="true">
              {c.status === "GOOD" ? "✓" : c.status === "IMPROVE" ? "↑" : "·"}
            </span>
            <span>
              <strong>{c.label}</strong> <span className="visually-hidden">{c.status === "GOOD" ? "looks good" : c.status === "IMPROVE" ? "could improve" : "note"}:</span> {c.detail}
            </span>
          </li>
        ))}
      </ul>
      <p className="feedback__note">Rule-based: it looks for the parts strong answers usually have. It can't tell whether your answer is right or convincing — that's your call.</p>
    </div>
  );
}

function ConfidencePicker({ value, onPick, disabled }: { value: number | null; onPick: (n: number) => void; disabled?: boolean }) {
  return (
    <fieldset className="confidence">
      <legend className="label">How ready do you feel to give this answer?</legend>
      <div className="confidence__options">
        {CONFIDENCE.map((label, i) => (
          <label key={label} className={`confidence__option ${value === i + 1 ? "is-on" : ""}`}>
            <input type="radio" name="confidence" checked={value === i + 1} disabled={disabled} onChange={() => onPick(i + 1)} />
            <span className="num">{i + 1}</span> {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Practice({ detail, question, onDone }: { detail: PrepDetail; question: PrepQuestion; onDone?: () => void }) {
  const practise = usePractise(detail.prep.id);
  const rate = useRateAttempt(detail.prep.id);
  const { notify } = useToast();
  const [answer, setAnswer] = useState("");
  const [timing, setTiming] = useState(false);
  const [seconds, setSeconds] = useStopwatch(timing);
  const [latest, setLatest] = useState<PracticeAttempt | null>(null);
  const previous = detail.attempts.filter((a) => a.questionId === question.id).slice().reverse();
  const completed = detail.prep.status !== "ACTIVE";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTiming(false);
    try {
      const attempt = await practise.mutateAsync({ questionId: question.id, answer, ...(seconds ? { durationSeconds: seconds } : {}) });
      setLatest(attempt);
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  // Shown immediately; reverted if the save fails.
  const [picked, setPicked] = useState<number | null>(null);
  async function pick(n: number) {
    if (!latest) return;
    setPicked(n);
    try {
      setLatest(await rate.mutateAsync({ attemptId: latest.id, confidence: n }));
    } catch (err) {
      notify(userMessage(err), "error");
    } finally {
      setPicked(null);
    }
  }

  return (
    <div className="practice">
      <p className="label">{SOURCE_LABEL[question.source]}</p>
      <h3 className="practice__q" tabIndex={-1}>
        {question.text}
      </h3>
      {question.hint && <p className="practice__hint">{question.hint}</p>}
      {latest ? (
        <>
          <blockquote className="practice__answer">{latest.answer}</blockquote>
          <Feedback attempt={latest} />
          <ConfidencePicker value={picked ?? latest.confidence} onPick={(n) => void pick(n)} />
          <div className="row wrap">
            <Button
              variant="ghost"
              onClick={() => {
                setAnswer(latest.answer);
                setLatest(null);
                setSeconds(0);
              }}
            >
              Try again
            </Button>
            {onDone && (
              <Button variant="signal" onClick={onDone}>
                Next question
              </Button>
            )}
          </div>
        </>
      ) : (
        <form className="stack" style={{ gap: 12 }} onSubmit={submit}>
          <label htmlFor={`answer-${question.id}`} className="visually-hidden">
            Your answer
          </label>
          <textarea
            id={`answer-${question.id}`}
            className="input practice__input"
            value={answer}
            maxLength={8000}
            disabled={completed}
            placeholder="Answer as you would out loud — then check its structure."
            onChange={(e) => {
              setAnswer(e.target.value);
              if (!timing && e.target.value && !seconds) setTiming(true);
            }}
          />
          <div className="practice__bar">
            <span className={`num practice__timer ${seconds > 150 ? "flare" : ""}`} aria-label={`Time spent ${mmss(seconds)}`}>
              {mmss(seconds)}
            </span>
            <span className="muted practice__words">{answer.trim() ? answer.trim().split(/\s+/).length : 0} words</span>
            <Button type="submit" variant="signal" loading={practise.isPending} disabled={!answer.trim() || completed}>
              Check my answer
            </Button>
          </div>
          {completed && <p className="muted">This preparation is completed — reopen it below to keep practising.</p>}
        </form>
      )}
      {previous.length > 0 && (
        <details className="practice__history">
          <summary className="label label--paper">
            {previous.length} earlier {previous.length === 1 ? "answer" : "answers"}
          </summary>
          <ol>
            {previous.map((a) => (
              <li key={a.id}>
                <p className="label">
                  {relativeTime(a.createdAt)} · {a.feedback.words} words{a.confidence ? ` · rated ${a.confidence}/5` : ""}
                  {a.mockId ? " · mock interview" : ""}
                </p>
                <p className="practice__old">{a.answer}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

function TopicCard({ topic, active, onSelect }: { topic: PrepTopicProgress; active: boolean; onSelect: () => void }) {
  const gap = topic.kind === "SKILL" && topic.inProfile === false;
  return (
    <button
      type="button"
      className={`topic ${active ? "is-active" : ""} ${gap ? "topic--gap" : ""}`}
      aria-pressed={active}
      aria-label={`${topic.title}: ${topic.practised} of ${topic.questions} practised${gap ? ", a skill gap" : ""}. Show only this topic's questions.`}
      onClick={onSelect}
      data-spotlight
    >
      <span className="label">{gap ? "Gap · from the posting" : SOURCE_LABEL[topic.source]}</span>
      <span className="topic__title">{topic.title}</span>
      <span className="topic__reason">{topic.reason}</span>
      <span className="topic__progress">
        <span className="topic__bar" aria-hidden="true">
          <span style={{ width: `${topic.questions ? (topic.practised / topic.questions) * 100 : 0}%` }} />
        </span>
        <span className="label">
          {topic.practised}/{topic.questions} practised{topic.bestConfidence ? ` · best ${topic.bestConfidence}/5` : ""}
        </span>
      </span>
    </button>
  );
}

function MockRunner({ detail, onExit }: { detail: PrepDetail; onExit: () => void }) {
  const start = useStartMock(detail.prep.id);
  const complete = useCompleteMock(detail.prep.id);
  const practise = usePractise(detail.prep.id);
  const { notify } = useToast();
  const reduced = useReducedMotion();
  const [count, setCount] = useState(5);
  const [perQuestion, setPerQuestion] = useState(120);
  const [session, setSession] = useState<{ mock: MockInterview; questions: PrepQuestion[] } | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [results, setResults] = useState<Array<{ question: PrepQuestion; attempt: PracticeAttempt | null }>>([]);
  const [finished, setFinished] = useState<MockInterview | null>(null);
  const [elapsed, setElapsed] = useStopwatch(!!session && !finished);
  const questionRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => questionRef.current?.focus(), [index, session]);

  if (finished) {
    return (
      <div className="mock mock--summary">
        <p className="label signal">Mock interview complete · simulated, no employer involved</p>
        <p className="display display-m">
          {finished.answered} of {finished.questionIds.length} questions answered.
        </p>
        <ol className="mock__results">
          {results.map(({ question, attempt }) => (
            <li key={question.id}>
              <p className="mock__rq">{question.text}</p>
              {attempt ? <Feedback attempt={attempt} /> : <p className="muted">Skipped.</p>}
            </li>
          ))}
        </ol>
        <p className="muted">Rate these answers from the practice list — your ratings count towards readiness.</p>
        <Button variant="signal" onClick={onExit}>
          Back to the plan
        </Button>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mock mock--setup">
        <p className="label">Simulated interview — no employer or recruiter is involved</p>
        <p className="mock__lede">CareerOS picks the questions you've practised least, across your topics. Answer each against the clock, then move on — like the real thing.</p>
        <div className="app-form__grid">
          <Field label="Questions">
            <select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[3, 4, 5, 6, 8].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Time per question">
            <select className="input" value={perQuestion} onChange={(e) => setPerQuestion(Number(e.target.value))}>
              {[60, 90, 120, 180, 300].map((s) => (
                <option key={s} value={s}>
                  {mmss(s)} minutes
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="row wrap">
          <Button
            variant="signal"
            size="l"
            loading={start.isPending}
            onClick={() =>
              void start
                .mutateAsync({ questionCount: count, secondsPerQuestion: perQuestion })
                .then((s) => {
                  setSession(s);
                  setElapsed(0);
                })
                .catch((err) => notify(userMessage(err), "error"))
            }
            data-cursor-label="Start"
          >
            Start the mock interview
          </Button>
          <Button variant="quiet" onClick={onExit}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  const question = session.questions[index]!;
  const left = session.mock.secondsPerQuestion - elapsed;
  const fraction = Math.max(0, Math.min(1, elapsed / session.mock.secondsPerQuestion));
  const last = index === session.questions.length - 1;

  async function next(skip: boolean) {
    let attempt: PracticeAttempt | null = null;
    if (!skip && answer.trim()) {
      try {
        attempt = await practise.mutateAsync({ questionId: question.id, answer, durationSeconds: elapsed, mockId: session!.mock.id });
      } catch (err) {
        notify(userMessage(err), "error");
        return;
      }
    }
    const all = [...results, { question, attempt }];
    setResults(all);
    setAnswer("");
    setElapsed(0);
    if (!last) {
      setIndex(index + 1);
      return;
    }
    if (!all.some((r) => r.attempt)) {
      notify("Answer at least one question to finish the mock interview.", "error");
      setResults(results);
      return;
    }
    try {
      setFinished(await complete.mutateAsync(session!.mock.id));
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  return (
    <div className="mock mock--live" role="region" aria-label="Mock interview">
      <div className="mock__top">
        <p className="label">
          Simulated · question {index + 1} of {session.questions.length}
        </p>
        <div className={`mock__clock ${left < 0 ? "is-over" : left < 20 ? "is-low" : ""}`} aria-label={left >= 0 ? `${mmss(left)} left` : `Over time by ${mmss(-left)}`}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="17" className="mock__clock-track" />
            <circle cx="20" cy="20" r="17" className="mock__clock-value" strokeDasharray={106.8} strokeDashoffset={106.8 * fraction} style={reduced ? { transition: "none" } : undefined} />
          </svg>
          <span className="num">{left >= 0 ? mmss(left) : `+${mmss(-left)}`}</span>
        </div>
      </div>
      <h3 ref={questionRef} tabIndex={-1} className="mock__q">
        {question.text}
      </h3>
      {left < 0 && <p className="mock__over">Time's up — wrap up your answer the way you would in the room.</p>}
      <label htmlFor="mock-answer" className="visually-hidden">
        Your answer
      </label>
      <textarea id="mock-answer" className="input practice__input" value={answer} maxLength={8000} onChange={(e) => setAnswer(e.target.value)} placeholder="Answer as you would out loud." />
      <div className="row wrap mock__actions">
        <Button variant="quiet" onClick={() => void next(true)}>
          Skip
        </Button>
        <Button variant="signal" loading={practise.isPending || complete.isPending} disabled={!answer.trim()} onClick={() => void next(false)}>
          {last ? "Finish interview" : "Next question"}
        </Button>
      </div>
    </div>
  );
}

function Details({ detail }: { detail: PrepDetail }) {
  const update = useUpdatePrep(detail.prep.id);
  const del = useDeletePrep(detail.prep.id);
  const navigate = useNavigate();
  const { notify } = useToast();
  const { prep } = detail;
  const [when, setWhen] = useState(toLocalInput(prep.interviewAt));
  const [type, setType] = useState<InterviewType>(prep.interviewType);
  const [notes, setNotes] = useState(prep.notes ?? "");
  const [confirming, setConfirming] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await update.mutateAsync({ version: prep.version, interviewAt: when ? new Date(when).toISOString() : null, interviewType: type, notes: notes.trim() || null });
      notify(type !== prep.interviewType ? "Saved — topics for the new interview type were added." : "Saved.");
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  return (
    <form className="prep-details" onSubmit={save}>
      <div className="app-form__grid">
        <Field label="Interview date and time">
          <input className="input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Kind of interview" hint="Changing it adds topics; nothing you've practised is lost.">
          <select className="input" value={type} onChange={(e) => setType(e.target.value as InterviewType)}>
            {Object.entries(TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Notes" className="app-form__wide" hint="Interviewers' names, format, what the recruiter told you.">
          <textarea className="input" maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
      <div className="row wrap">
        <Button type="submit" variant="signal" loading={update.isPending}>
          Save details
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            void update
              .mutateAsync({ version: prep.version, status: prep.status === "ACTIVE" ? "COMPLETED" : "ACTIVE" })
              .then(() => notify(prep.status === "ACTIVE" ? "Marked as completed." : "Reopened."))
              .catch((err) => notify(userMessage(err), "error"))
          }
        >
          {prep.status === "ACTIVE" ? "Mark as completed" : "Reopen"}
        </Button>
        <Button type="button" variant="quiet" onClick={() => setConfirming(true)}>
          Delete
        </Button>
      </div>
      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Delete this preparation?">
        <div className="stack" style={{ gap: 20 }}>
          <p className="muted">Your plan, practice answers and mock interviews for {prep.company} are erased. The application itself isn't touched.</p>
          <div className="app-form__actions">
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={del.isPending}
              onClick={() =>
                void del
                  .mutateAsync()
                  .then(() => {
                    notify("Preparation deleted.");
                    navigate("/app/interviews", { viewTransition: true });
                  })
                  .catch((err) => notify(userMessage(err), "error"))
              }
            >
              Delete
            </Button>
          </div>
        </div>
      </Dialog>
    </form>
  );
}

function AddQuestion({ prepId }: { prepId: string }) {
  const add = useAddQuestion(prepId);
  const { notify } = useToast();
  const [text, setText] = useState("");
  return (
    <form
      className="row wrap add-question"
      onSubmit={(e) => {
        e.preventDefault();
        void add
          .mutateAsync({ text: text.trim() })
          .then(() => {
            setText("");
            notify("Question added to “Your own questions”.");
          })
          .catch((err) => notify(userMessage(err), "error"));
      }}
    >
      <label htmlFor="own-question" className="visually-hidden">
        Add a question you expect
      </label>
      <input id="own-question" className="input" placeholder="Add a question you expect to be asked…" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" variant="ghost" size="s" loading={add.isPending} disabled={!text.trim()}>
        Add
      </Button>
    </form>
  );
}

export function InterviewPrepPage({ prepId }: { prepId: string }) {
  const prep = useInterviewPrep(prepId);
  if (prep.isPending) return <LoadingBlock label="Loading your preparation" />;
  if (prep.isError) {
    return prep.error instanceof ApiError && prep.error.kind === "not_found" ? (
      <EmptyState title="This preparation isn't here." body="It may have been deleted." action={<Link to="/app/interviews">Back to interviews</Link>} />
    ) : (
      <ErrorState message={userMessage(prep.error)} onRetry={() => prep.refetch()} />
    );
  }
  return <Workspace detail={prep.data} />;
}

function Workspace({ detail }: { detail: PrepDetail }) {
  const { prep } = detail;
  const hide = useHideQuestion(prep.id);
  const [topic, setTopic] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [mocking, setMocking] = useState(false);
  const practiceRef = useRef<HTMLDivElement>(null);
  const visible = useMemo(() => detail.questions.filter((q) => !q.hidden && (!topic || q.topicKey === topic)), [detail.questions, topic]);
  const current = detail.questions.find((q) => q.id === selected) ?? null;
  const left = countdown(prep.interviewAt);
  const topicTitle = (key: string) => detail.topics.find((t) => t.key === key)?.title ?? "Your own questions";

  const choose = (id: string) => {
    setSelected(id);
    // On narrow screens the practice panel sits below the list.
    requestAnimationFrame(() => practiceRef.current?.querySelector<HTMLElement>(".practice__q")?.focus({ preventScroll: false }));
  };
  const nextQuestion = () => {
    const i = visible.findIndex((q) => q.id === selected);
    const next = visible.slice(i + 1).find((q) => q.attempts === 0) ?? visible[i + 1];
    if (next) choose(next.id);
    else setSelected(null);
  };

  return (
    <div className="prep">
      <header className="prep__head">
        <nav aria-label="Breadcrumb" className="label">
          <Link to="/app/interviews" viewTransition>
            Interviews
          </Link>{" "}
          / {prep.company}
        </nav>
        <div className="prep__title-row">
          <div className="stack" style={{ gap: 10 }}>
            <p className="label label--paper">
              {prep.company} · {TYPE_LABEL[prep.interviewType]} interview{prep.status === "COMPLETED" ? " · completed" : ""}
            </p>
            <h1 className="display display-l">{prep.role}</h1>
            <p className="prep__when">
              {left ? (
                <>
                  <span className="prep__left">{left}</span> <span className="muted">· {formatDateTime(prep.interviewAt)}</span>
                </>
              ) : (
                <a href="#details" className="muted">
                  Add the interview date →
                </a>
              )}
            </p>
            {detail.application && (
              <p className="label">
                {detail.application.exists ? (
                  <Link to={`/app/applications/${detail.application.id}`} viewTransition>
                    Application · {STATUS_LABEL[detail.application.status as keyof typeof STATUS_LABEL] ?? detail.application.status} →
                  </Link>
                ) : (
                  "The linked application was deleted — this preparation is kept."
                )}
              </p>
            )}
          </div>
          <div className="prep__ready">
            <ReadinessMeter readiness={detail.readiness} label="Preparation" compact />
            <p className="label">Describes your preparation — it can't predict the outcome.</p>
          </div>
        </div>
      </header>

      {mocking ? (
        <MockRunner detail={detail} onExit={() => setMocking(false)} />
      ) : (
        <>
          <section id="plan" aria-labelledby="plan-heading" className="prep__section">
            <SectionRule id="plan-heading" label="Your plan" meta={`${detail.topics.length} topics`} />
            <div className="topics">
              {detail.topics.map((t) => (
                <TopicCard key={t.key} topic={t} active={topic === t.key} onSelect={() => setTopic(topic === t.key ? null : t.key)} />
              ))}
            </div>
          </section>

          <section id="practice" aria-labelledby="practice-heading" className="prep__section">
            <SectionRule id="practice-heading" label={topic ? `Practise · ${topicTitle(topic)}` : "Practise"} meta={`${visible.length} questions`} />
            <div className="prep__practice">
              <div className="qlist-wrap">
                <ol className="qlist">
                  {visible.map((q) => (
                    <li key={q.id} className={`qlist__item ${selected === q.id ? "is-active" : ""}`}>
                      <button type="button" className="qlist__btn" onClick={() => choose(q.id)} aria-current={selected === q.id ? "true" : undefined}>
                        <span className={`qlist__dot ${q.attempts ? (q.latestConfidence && q.latestConfidence >= 4 ? "is-ready" : "is-done") : ""}`} aria-hidden="true" />
                        <span className="qlist__text">{q.text}</span>
                        <span className="label qlist__meta">
                          {!topic && `${topicTitle(q.topicKey)} · `}
                          {q.attempts ? `${q.attempts}× · ${q.latestConfidence ? `${q.latestConfidence}/5` : "not rated"}` : "not practised"}
                        </span>
                      </button>
                      <button type="button" className="qlist__hide label" onClick={() => void hide.mutate({ questionId: q.id, hidden: true })} aria-label={`Hide question: ${q.text}`}>
                        Hide
                      </button>
                    </li>
                  ))}
                </ol>
                <AddQuestion prepId={prep.id} />
                {detail.questions.some((q) => q.hidden) && (
                  <details className="hidden-qs">
                    <summary className="label">{detail.questions.filter((q) => q.hidden).length} hidden</summary>
                    <ul>
                      {detail.questions
                        .filter((q) => q.hidden)
                        .map((q) => (
                          <li key={q.id}>
                            <span>{q.text}</span>
                            <button type="button" className="link-button" onClick={() => void hide.mutate({ questionId: q.id, hidden: false })}>
                              Show
                            </button>
                          </li>
                        ))}
                    </ul>
                  </details>
                )}
              </div>
              <div className="practice-pane" ref={practiceRef}>
                {current ? (
                  <Practice key={current.id} detail={detail} question={current} onDone={nextQuestion} />
                ) : (
                  <div className="practice practice--idle">
                    <p className="display display-m">Pick a question to practise.</p>
                    <p className="muted">Write the answer you'd give out loud. CareerOS checks its structure, then you rate how ready you feel.</p>
                    {visible[0] && (
                      <Button variant="ghost" onClick={() => choose((visible.find((q) => q.attempts === 0) ?? visible[0])!.id)}>
                        Start with the first unpractised question
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          <section id="mock" aria-labelledby="mock-heading" className="prep__section">
            <SectionRule id="mock-heading" label="Mock interview" meta={`${detail.mocks.filter((m) => m.status === "COMPLETED").length} completed`} />
            <div className="mock-intro">
              <p>Several questions in a row, against the clock — simulated, with no employer involved.</p>
              <Button variant="signal" onClick={() => setMocking(true)} disabled={prep.status !== "ACTIVE"} data-cursor-label="Start">
                Run a mock interview
              </Button>
            </div>
            {detail.mocks.length > 0 && (
              <ul className="mock-history">
                {detail.mocks.map((m) => (
                  <li key={m.id}>
                    <span className="label">{formatDateTime(m.startedAt)}</span>
                    <span>
                      {m.status === "COMPLETED" ? `Completed · ${m.answered} of ${m.questionIds.length} answered` : m.status === "ABANDONED" ? "Abandoned" : "In progress"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="readiness" aria-labelledby="readiness-heading" className="prep__section">
            <SectionRule id="readiness-heading" label="What's left" />
            <ReadinessMeter readiness={detail.readiness} label="Preparation checks" />
          </section>

          <section id="details" aria-labelledby="details-heading" className="prep__section">
            <SectionRule id="details-heading" label="Details" />
            {prep.status === "COMPLETED" && <Notice tone="ok">Marked as completed. Reopen it to keep practising.</Notice>}
            <Details key={prep.version} detail={detail} />
          </section>
        </>
      )}
    </div>
  );
}
