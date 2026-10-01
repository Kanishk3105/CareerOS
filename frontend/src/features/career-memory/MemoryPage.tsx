import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router";
import { Button, Dialog, EmptyState, ErrorState, Field, Notice, SectionRule, Skeleton } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { userMessage } from "../../services/api/errors";
import type { MemoryCategory, MemoryItem, MemoryVisibility } from "../../types/api";
import { formatDate, humanize, pad2 } from "../../utils/format";
import { useCreateMemory, useDeleteMemory, useMemory, useUpdateMemory } from "./api";
import { SplitHeadline } from "../../components/experience/motion";
import { useProfile } from "../profile/api";
import { useResumes } from "../resumes/api";
import { useAnswers } from "../insights/api";
import { AnswersSection } from "./AnswersSection";
import "./memory.css";

/** Plain-language names for what each memory is about. */
const CATEGORY_LABEL: Record<MemoryCategory, string> = {
  CAREER_GOALS: "A career goal",
  SKILLS: "A skill",
  TECHNOLOGIES: "A technology",
  EXPERIENCE: "Experience",
  ACHIEVEMENTS: "An achievement",
  EDUCATION: "Education",
  JOB_PREFERENCES: "A role you want",
  CAREER_INTERESTS: "An interest",
  PROFESSIONAL_OBJECTIVES: "An objective",
  LEARNING_OBJECTIVES: "Something to learn",
  CAREER_DECISIONS: "A decision",
  INTERVIEW_HISTORY: "An interview",
  PREFERENCES: "A preference",
  USER_PROVIDED_FACT: "A fact",
};
const CATEGORIES = Object.keys(CATEGORY_LABEL) as MemoryCategory[];

/** Categories matching actually reads (when shared). Others are kept for you and future features. */
const USED_BY_MATCHING = new Set<MemoryCategory>(["JOB_PREFERENCES", "PROFESSIONAL_OBJECTIVES", "CAREER_INTERESTS", "CAREER_GOALS"]);

const usedForMatching = (v: MemoryVisibility) => v !== "PRIVATE";

function Overview() {
  const profile = useProfile();
  const resumes = useResumes();
  const answers = useAnswers();
  const p = profile.data?.data ?? null;
  if (profile.isPending) return <Skeleton lines={4} />;
  if (!p) {
    return (
      <EmptyState title="CareerOS doesn't know you yet." body="Upload your resume or fill in your profile — everything CareerOS learns shows up here, with where it came from." action={<Link to="/app/profile#resume">Start with your resume</Link>} />
    );
  }
  const primary = resumes.data?.find((r) => r.isPrimary);
  const facts: Array<{ what: string; source: string; href: string }> = [];
  if (p.currentRole || p.yearsOfExperience != null)
    facts.push({ what: [p.currentRole, p.yearsOfExperience != null ? `${p.yearsOfExperience} years of experience` : null].filter(Boolean).join(" · "), source: "Profile", href: "/app/profile#identity" });
  if (p.skills.length) facts.push({ what: `${p.skills.length} skills — ${p.skills.slice(0, 5).map((s) => s.name).join(", ")}${p.skills.length > 5 ? "…" : ""}`, source: "Profile", href: "/app/profile#skills" });
  if (p.preferences.targetRoles.length) facts.push({ what: `Aiming for ${p.preferences.targetRoles.join(", ")}`, source: "Profile", href: "/app/profile#direction" });
  if (p.preferences.workArrangement || p.preferences.preferredLocations.length)
    facts.push({ what: `Prefers ${[p.preferences.workArrangement ? humanize(p.preferences.workArrangement).toLowerCase() : null, ...p.preferences.preferredLocations].filter(Boolean).join(", ")}`, source: "Profile", href: "/app/profile#direction" });
  if ((p.experience as unknown[]).length || (p.education as unknown[]).length)
    {
    const roles = (p.experience as unknown[]).length;
    const quals = (p.education as unknown[]).length;
    facts.push({ what: `${roles} role${roles === 1 ? "" : "s"} and ${quals} qualification${quals === 1 ? "" : "s"} on record`, source: "Profile", href: "/app/profile#experience" });
  }
  if (primary) facts.push({ what: `Primary resume “${primary.label}” — ${primary.reviewStatus === "APPLIED" ? "reviewed" : "not reviewed yet"}`, source: "Resume", href: "/app/profile#resume" });
  if (answers.data?.answers.length) facts.push({ what: `${answers.data.answers.length} saved application answers`, source: "Answers", href: "#answers" });

  return (
    <ul className="remembers">
      {facts.map((f) => (
        <li key={f.what}>
          <Link to={f.href} className="remembers__row" viewTransition>
            <span className="remembers__what">{f.what}</span>
            <span className="label remembers__src">{f.source}</span>
            <span className="label remembers__edit" aria-hidden="true">
              Change →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AddMemoryForm() {
  const create = useCreateMemory();
  const { notify } = useToast();
  const [category, setCategory] = useState<MemoryCategory>("JOB_PREFERENCES");
  const [content, setContent] = useState("");
  const [forMatching, setForMatching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await create.mutateAsync({ category, content: content.trim(), visibility: forMatching ? "AI_CONTEXT" : "PRIVATE" });
      notify("Remembered.");
      setContent("");
    } catch (err) {
      setError(userMessage(err));
    }
  }

  return (
    <form className="memory-form" onSubmit={onSubmit}>
      <Field label="What is it?">
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value as MemoryCategory)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="What should CareerOS remember?">
        <textarea className="input" value={content} maxLength={2000} placeholder="e.g. I want to move into platform engineering within two years." onChange={(e) => setContent(e.target.value)} />
      </Field>
      <label className="switch">
        <input type="checkbox" role="switch" checked={forMatching} onChange={(e) => setForMatching(e.target.checked)} />
        <span className="switch__track" aria-hidden="true" />
        <span>
          Use for matching
          <span className="switch__help">{forMatching ? (USED_BY_MATCHING.has(category) ? "Recommendations will take it into account." : "Available to CareerOS features; matching reads goals, target roles and interests.") : "Private — only you see it."}</span>
        </span>
      </label>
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
  const on = usedForMatching(item.visibility);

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

  async function toggle(next: boolean) {
    try {
      await update.mutateAsync({ id: item.id, visibility: next ? "AI_CONTEXT" : "PRIVATE" });
      notify(next ? "Now used for matching." : "Now private.");
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  const source = item.provenance.createdBy === "USER" ? "You told CareerOS" : `Added by ${humanize(item.provenance.createdBy).toLowerCase()}${item.provenance.sourceSubsystem ? ` (${item.provenance.sourceSubsystem})` : ""}`;

  return (
    <li className="memory-item">
      <p className="label">{CATEGORY_LABEL[item.category]}</p>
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
      <dl className="memory-item__facts">
        <div>
          <dt className="label">Source</dt>
          <dd>{source}</dd>
        </div>
        <div>
          <dt className="label">Date</dt>
          <dd>{formatDate(item.createdAt)}</dd>
        </div>
        <div>
          <dt className="label">Visibility</dt>
          <dd>{item.visibility === "PRIVATE" ? "Only you" : item.visibility === "SHARED" ? "Shared with CareerOS features" : "CareerOS may use it"}</dd>
        </div>
      </dl>
      <div className="memory-item__meta">
        <label className="switch switch--small">
          <input type="checkbox" role="switch" checked={on} disabled={update.isPending} onChange={(e) => void toggle(e.target.checked)} />
          <span className="switch__track" aria-hidden="true" />
          <span>Use for matching</span>
        </label>
        <span className="memory-item__spacer" />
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
          <p className="muted">“{item.content}” will no longer be part of what CareerOS remembers.</p>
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
    for (const item of memory.data ?? []) map.set(item.category, [...(map.get(item.category) ?? []), item]);
    return CATEGORIES.filter((c) => map.has(c)).map((c) => [c, map.get(c)!] as const);
  }, [memory.data]);

  return (
    <div className="memory">
      <header className="memory__head">
        <p className="label">Memory</p>
        <SplitHeadline text="CareerOS remembers." accent={["remembers."]} className="display display-l" />
        <p className="lede">Everything CareerOS knows about you, where it came from, and whether it's used for matching. Change or forget any of it.</p>
      </header>

      <section aria-labelledby="overview-heading" className="stack memory__section" style={{ gap: 16 }}>
        <SectionRule id="overview-heading" label="From your profile and resume" />
        <Overview />
      </section>

      <div className="memory__cols">
        <section aria-labelledby="known-heading" className="stack memory__section" style={{ gap: 20 }}>
          <SectionRule id="known-heading" label="Things you told CareerOS" meta={memory.data ? pad2(memory.data.length) : undefined} />
          {memory.isPending ? (
            <Skeleton lines={5} />
          ) : memory.isError ? (
            <ErrorState message={userMessage(memory.error)} onRetry={() => memory.refetch()} />
          ) : groups.length === 0 ? (
            <EmptyState title="Nothing yet." body="Tell CareerOS about a role you want or a goal — shared ones sharpen your recommendations." />
          ) : (
            <ul className="memory__list">{groups.flatMap(([, items]) => items.map((item) => <MemoryRow key={item.id} item={item} />))}</ul>
          )}
        </section>

        <section aria-labelledby="add-heading" className="stack memory__section" style={{ gap: 20 }}>
          <SectionRule id="add-heading" label="Tell CareerOS something" />
          <AddMemoryForm />
        </section>
      </div>

      <AnswersSection />
    </div>
  );
}
