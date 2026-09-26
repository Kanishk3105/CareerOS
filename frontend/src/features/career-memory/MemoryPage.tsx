import { FormEvent, useMemo, useState } from "react";
import { Button, Dialog, EmptyState, ErrorState, Field, Notice, SectionRule, Skeleton } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { userMessage } from "../../services/api/errors";
import type { MemoryCategory, MemoryItem, MemoryVisibility } from "../../types/api";
import { formatDate, humanize, pad2 } from "../../utils/format";
import { useCreateMemory, useDeleteMemory, useMemory, useUpdateMemory } from "./api";
import { SplitHeadline } from "../../components/experience/motion";
import "./memory.css";

const CATEGORIES: MemoryCategory[] = [
  "CAREER_GOALS",
  "SKILLS",
  "TECHNOLOGIES",
  "EXPERIENCE",
  "ACHIEVEMENTS",
  "EDUCATION",
  "JOB_PREFERENCES",
  "CAREER_INTERESTS",
  "PROFESSIONAL_OBJECTIVES",
  "LEARNING_OBJECTIVES",
  "CAREER_DECISIONS",
  "INTERVIEW_HISTORY",
  "PREFERENCES",
  "USER_PROVIDED_FACT",
];

/** Plain-language explanation of each visibility level (SRS-009 privacy). */
const VISIBILITY: Record<MemoryVisibility, { label: string; help: string }> = {
  PRIVATE: { label: "Private", help: "Only you see it. Never used by matching or AI." },
  AI_CONTEXT: { label: "Use for matching", help: "CareerOS may use it to personalise job matching." },
  SHARED: { label: "Shared", help: "Available to CareerOS features that you enable." },
};

function AddMemoryForm() {
  const create = useCreateMemory();
  const { notify } = useToast();
  const [category, setCategory] = useState<MemoryCategory>("CAREER_GOALS");
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<MemoryVisibility>("PRIVATE");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await create.mutateAsync({ category, content: content.trim(), visibility });
      notify("Remembered.");
      setContent("");
    } catch (err) {
      setError(userMessage(err));
    }
  }

  return (
    <form className="memory-form" onSubmit={onSubmit}>
      <Field label="Kind of fact">
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value as MemoryCategory)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {humanize(c)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="What should CareerOS remember?" className="memory-form__wide">
        <textarea
          className="input"
          value={content}
          maxLength={2000}
          placeholder="e.g. I want to move into platform engineering within two years."
          onChange={(e) => setContent(e.target.value)}
        />
      </Field>
      <fieldset className="memory-form__vis memory-form__wide">
        <legend className="label">Who can use it</legend>
        {(Object.keys(VISIBILITY) as MemoryVisibility[]).map((v) => (
          <label key={v} className={`vis-option ${visibility === v ? "is-on" : ""}`}>
            <input
              type="radio"
              name="visibility"
              value={v}
              checked={visibility === v}
              onChange={() => setVisibility(v)}
              aria-labelledby={`vis-${v}-label`}
              aria-describedby={`vis-${v}-help`}
            />
            <span id={`vis-${v}-label`} className="vis-option__label">
              {VISIBILITY[v].label}
            </span>
            <span id={`vis-${v}-help`} className="vis-option__help">
              {VISIBILITY[v].help}
            </span>
          </label>
        ))}
      </fieldset>
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="signal" loading={create.isPending} disabled={!content.trim()}>
        Remember this
      </Button>
    </form>
  );
}

function MemoryRow({ item }: { item: MemoryItem }) {
  const update = useUpdateMemory();
  const del = useDeleteMemory();
  const { notify } = useToast();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState(item.content);

  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await update.mutateAsync({ id: item.id, content: draft.trim() });
      notify("Updated — the previous version is kept in history.");
      setEditing(false);
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  async function changeVisibility(v: MemoryVisibility) {
    try {
      await update.mutateAsync({ id: item.id, visibility: v });
      notify(`Now: ${VISIBILITY[v].label}.`);
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  return (
    <li className="memory-item">
      {editing ? (
        <form className="stack" style={{ gap: 10 }} onSubmit={save}>
          <label className="visually-hidden" htmlFor={`edit-${item.id}`}>
            Edit memory
          </label>
          <textarea id={`edit-${item.id}`} className="input" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
          <div className="row">
            <Button type="submit" size="s" variant="signal" loading={update.isPending} disabled={!draft.trim()}>
              Save
            </Button>
            <Button type="button" size="s" variant="quiet" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <p className="memory-item__content">{item.content}</p>
      )}
      <div className="memory-item__meta">
        <span className="label">Added {formatDate(item.createdAt)} · by {item.provenance.createdBy === "USER" ? "you" : humanize(item.provenance.createdBy)}</span>
        <label className="memory-item__vis">
          <select
            aria-label="Who can use this memory"
            className="input input--compact"
            value={item.visibility}
            disabled={update.isPending}
            onChange={(e) => void changeVisibility(e.target.value as MemoryVisibility)}
          >
            {(Object.keys(VISIBILITY) as MemoryVisibility[]).map((v) => (
              <option key={v} value={v}>
                {VISIBILITY[v].label}
              </option>
            ))}
          </select>
        </label>
        {!editing && (
          <Button size="s" variant="quiet" onClick={() => setEditing(true)}>
            Edit
          </Button>
        )}
        <Button size="s" variant="quiet" onClick={() => setConfirming(true)}>
          Forget
        </Button>
      </div>
      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Forget this?">
        <div className="stack" style={{ gap: 20 }}>
          <p className="muted">“{item.content}” will no longer be part of your career memory.</p>
          <div className="app-form__actions">
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={del.isPending}
              onClick={() =>
                void del
                  .mutateAsync(item.id)
                  .then(() => notify("Forgotten."))
                  .catch((err) => notify(userMessage(err), "error"))
              }
            >
              Forget
            </Button>
          </div>
        </div>
      </Dialog>
    </li>
  );
}

export function MemoryPage() {
  const memory = useMemory();
  const groups = useMemo(() => {
    const map = new Map<MemoryCategory, MemoryItem[]>();
    for (const item of memory.data ?? []) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return CATEGORIES.filter((c) => map.has(c)).map((c) => [c, map.get(c)!] as const);
  }, [memory.data]);

  return (
    <div className="memory">
      <header className="memory__head">
        <p className="label">Career memory</p>
        <SplitHeadline text="What CareerOS knows about you." accent={["you."]} className="display display-l" />
        <p className="lede">
          Small, dated facts about your goals, skills and decisions. You choose what each one may be used for — and editing never erases history.
        </p>
      </header>

      <div className="memory__cols">
        <section aria-labelledby="add-heading" className="stack" style={{ gap: 20 }}>
          <SectionRule id="add-heading" label="Add a memory" />
          <AddMemoryForm />
        </section>

        <section aria-labelledby="known-heading" className="stack" style={{ gap: 28 }}>
          <SectionRule id="known-heading" label="Remembered" meta={memory.data ? pad2(memory.data.length) : undefined} />
          {memory.isPending ? (
            <Skeleton lines={5} />
          ) : memory.isError ? (
            <ErrorState message={userMessage(memory.error)} onRetry={() => memory.refetch()} />
          ) : groups.length === 0 ? (
            <EmptyState title="Nothing remembered yet." body="Start with a career goal — the dashboard and matching use it to point you in the right direction." />
          ) : (
            groups.map(([category, items]) => (
              <div key={category} className="memory__group">
                <h3 className="label label--paper">
                  {humanize(category)} <span className="muted num">{pad2(items.length)}</span>
                </h3>
                <ul className="memory__list">
                  {items.map((item) => (
                    <MemoryRow key={item.id} item={item} />
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
