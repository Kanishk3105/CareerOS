import { FormEvent, useState } from "react";
import { Button, EmptyState, ErrorState, SectionRule, Skeleton } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { userMessage } from "../../services/api/errors";
import type { JobQuestion, SavedAnswer } from "../../types/api";
import { relativeTime } from "../../utils/format";
import { useAnswers, useDeleteAnswer, useSaveAnswer } from "../insights/api";

function AnswerControl({ q, value, onChange, id }: { q: JobQuestion; value: string; onChange: (v: string) => void; id: string }) {
  if (q.options) {
    return (
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {q.options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  }
  return <input id={id} className="input" value={value} placeholder={q.helpText} onChange={(e) => onChange(e.target.value)} />;
}

function SavedRow({ answer, question }: { answer: SavedAnswer; question: JobQuestion | undefined }) {
  const save = useSaveAnswer();
  const del = useDeleteAnswer();
  const { notify } = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(answer.answer);
  const id = `ans-${answer.questionKey.replace(/[^a-z0-9]/gi, "-")}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await save.mutateAsync({ key: answer.questionKey, answer: value });
      setEditing(false);
      notify("Answer updated — used from your next application.");
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  return (
    <li className="answer">
      <div className="answer__q">
        <p className="answer__label">{answer.label}</p>
        {editing && question ? (
          <form className="row wrap" onSubmit={submit}>
            <label className="visually-hidden" htmlFor={id}>
              {answer.label}
            </label>
            <AnswerControl q={question} value={value} onChange={setValue} id={id} />
            <Button size="s" type="submit" variant="signal" loading={save.isPending} disabled={!value.trim()}>
              Save
            </Button>
            <Button size="s" type="button" variant="quiet" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <p className="answer__value">{answer.answer}</p>
        )}
        <p className="label">
          {answer.sensitive ? "Sensitive · you confirm it on every application" : "Reused automatically"} · {answer.useCount ? `used ${answer.useCount}×` : "not used yet"} · updated {relativeTime(answer.updatedAt)}
        </p>
      </div>
      {!editing && (
        <div className="answer__actions">
          {question && (
            <Button size="s" variant="quiet" onClick={() => setEditing(true)}>
              Edit
            </Button>
          )}
          <Button size="s" variant="quiet" loading={del.isPending} onClick={() => void del.mutateAsync(answer.questionKey).then(() => notify("Forgotten — you'll be asked next time.")).catch((err) => notify(userMessage(err), "error"))}>
            Forget
          </Button>
        </div>
      )}
    </li>
  );
}

function Unanswered({ q }: { q: JobQuestion }) {
  const save = useSaveAnswer();
  const { notify } = useToast();
  const [value, setValue] = useState("");
  const id = `pre-${q.key.replace(/[^a-z0-9]/gi, "-")}`;
  return (
    <li className="answer answer--open">
      <form
        className="answer__q"
        onSubmit={(e) => {
          e.preventDefault();
          void save
            .mutateAsync({ key: q.key, answer: value })
            .then(() => notify("Saved. Applications will use it."))
            .catch((err) => notify(userMessage(err), "error"));
        }}
      >
        <label htmlFor={id} className="answer__label">
          {q.label}
          {q.sensitive && <span className="label signal"> · sensitive</span>}
        </label>
        <div className="row wrap">
          <AnswerControl q={q} value={value} onChange={setValue} id={id} />
          <Button size="s" type="submit" variant="ghost" loading={save.isPending} disabled={!value.trim()}>
            Save
          </Button>
        </div>
      </form>
    </li>
  );
}

/** Application-question memory: what CareerOS reuses, where it came from, and how to change it. */
export function AnswersSection() {
  const answers = useAnswers();
  const [showAll, setShowAll] = useState(false);
  if (answers.isPending) return <Skeleton lines={4} />;
  if (answers.isError) return <ErrorState message={userMessage(answers.error)} onRetry={() => answers.refetch()} />;
  const { answers: saved, questions } = answers.data;
  const byKey = new Map(questions.map((q) => [q.key, q]));
  const open = questions.filter((q) => !saved.some((a) => a.questionKey === q.key));
  const shownOpen = showAll ? open : open.slice(0, 4);

  return (
    <section id="answers" aria-labelledby="answers-heading" className="stack memory__section" style={{ gap: 18 }}>
      <SectionRule id="answers-heading" label="Application answers" meta={String(saved.length).padStart(2, "0")} />
      <p className="muted memory__lede">
        Answers to common application questions. Easy Apply reuses them for the same question at the next employer — work authorisation for one region is never used for another. Salary, legal and demographic answers are always shown for your confirmation.
      </p>
      {saved.length === 0 ? (
        <EmptyState title="No saved answers yet." body="Answer a question when you apply and tick “Remember” — or answer the common ones below now." />
      ) : (
        <ul className="answers">
          {saved.map((a) => (
            <SavedRow key={a.id} answer={a} question={byKey.get(a.questionKey)} />
          ))}
        </ul>
      )}
      {open.length > 0 && (
        <>
          <p className="label label--paper">Answer ahead of time</p>
          <ul className="answers">
            {shownOpen.map((q) => (
              <Unanswered key={q.key} q={q} />
            ))}
          </ul>
          {open.length > 4 && (
            <div>
              <Button size="s" variant="ghost" onClick={() => setShowAll((s) => !s)}>
                {showAll ? "Show fewer" : `Show all ${open.length} questions`}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
