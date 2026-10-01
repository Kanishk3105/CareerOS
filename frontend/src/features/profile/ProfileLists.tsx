import { FormEvent, ReactNode, useState } from "react";
import { Button, Field, Notice, SectionRule } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { userMessage } from "../../services/api/errors";
import type { EducationRecord, ExperienceRecord, ProjectRecord, UserProfile } from "../../types/api";
import { useSaveProfile } from "./api";

const year = (iso: string | null) => (iso ? iso.slice(0, 7).replace(/-(\d\d)$/, (_, m: string) => `/${m}`) : null);
const list = (raw: string) =>
  raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
/** "2021", "2021-03" or "03/2021" → an ISO date the API accepts; anything else is left out. */
function toIsoDate(raw: string): string | null {
  const v = raw.trim();
  if (/^\d{4}$/.test(v)) return v;
  if (/^\d{4}-\d{2}$/.test(v)) return v;
  const mmyyyy = /^(\d{1,2})\/(\d{4})$/.exec(v);
  if (mmyyyy) return `${mmyyyy[2]}-${mmyyyy[1]!.padStart(2, "0")}`;
  return null;
}

/** A list section: entries with Remove, and an add form. Lists save immediately — the server replaces the list as a whole. */
function ListSection<T extends { id?: string }>({
  id,
  label,
  items,
  render,
  describe,
  profile,
  field,
  addForm,
  serialize = (xs) => xs,
}: {
  id: string;
  label: string;
  items: T[];
  render: (item: T) => ReactNode;
  describe: (item: T) => string;
  profile: UserProfile | null;
  field: "experience" | "education" | "projects" | "certifications" | "achievements";
  addForm: (add: (item: unknown) => Promise<boolean>, saving: boolean) => ReactNode;
  /** How the list is sent back to the API (achievements are plain strings there). */
  serialize?: (items: T[]) => unknown[];
}) {
  const save = useSaveProfile(profile !== null);
  const { notify } = useToast();

  async function persist(next: unknown[], message: string): Promise<boolean> {
    try {
      await save.mutateAsync({ [field]: next });
      notify(message);
      return true;
    } catch (err) {
      notify(userMessage(err), "error");
      return false;
    }
  }

  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="stack profile__section" style={{ gap: 16 }}>
      <SectionRule id={`${id}-heading`} label={label} meta={String(items.length).padStart(2, "0")} />
      {items.length > 0 && (
        <ul className="profile__exp">
          {items.map((item, i) => (
            <li key={item.id ?? i} className="profile__entry">
              <span className="profile__entry-body">{render(item)}</span>
              <Button
                type="button"
                variant="quiet"
                size="s"
                onClick={() => void persist(serialize(items.filter((_, j) => j !== i)), "Removed.")}
                aria-label={`Remove ${describe(item)}`}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {profile ? (
        addForm((item) => persist([...serialize(items), item], "Added to your profile."), save.isPending)
      ) : (
        <p className="muted">Save your name above first — then add entries here.</p>
      )}
    </section>
  );
}

function AddForm({ onSubmit, children, disabled, saving, label }: { onSubmit: () => Promise<boolean>; children: ReactNode; disabled: boolean; saving: boolean; label: string }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <div>
        <Button type="button" variant="ghost" size="s" onClick={() => setOpen(true)}>
          + {label}
        </Button>
      </div>
    );
  }
  return (
    <form
      className="profile__add"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void onSubmit().then((ok) => ok && setOpen(false));
      }}
    >
      {children}
      <div className="row">
        <Button type="submit" variant="signal" size="s" loading={saving} disabled={disabled}>
          Add
        </Button>
        <Button type="button" variant="quiet" size="s" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function ExperienceList({ profile }: { profile: UserProfile | null }) {
  const items = (profile?.experience ?? []) as ExperienceRecord[];
  const [f, setF] = useState({ role: "", organization: "", start: "", end: "", current: false });
  const [error, setError] = useState<string | null>(null);
  return (
    <ListSection
      id="experience"
      label="Experience"
      items={items}
      field="experience"
      profile={profile}
      describe={(x) => `${x.role} at ${x.organization}`}
      render={(x) => (
        <>
          <strong>{x.role}</strong> <span className="muted">· {x.organization}</span>
          {x.current ? <span className="label signal"> Current</span> : null}
          {(x.startDate || x.endDate) && (
            <span className="label">
              {" "}
              {year(x.startDate) ?? "…"} — {x.current ? "now" : year(x.endDate) ?? "…"}
            </span>
          )}
        </>
      )}
      addForm={(add, saving) => (
        <AddForm
          label="Add a role"
          saving={saving}
          disabled={!f.role.trim() || !f.organization.trim()}
          onSubmit={async () => {
            setError(null);
            const start = f.start ? toIsoDate(f.start) : null;
            const end = f.end && !f.current ? toIsoDate(f.end) : null;
            if ((f.start && !start) || (f.end && !f.current && !end)) {
              setError("Use a year (2021) or month and year (03/2021).");
              return false;
            }
            const ok = await add({ role: f.role.trim(), organization: f.organization.trim(), startDate: start, endDate: end, current: f.current });
            if (ok) setF({ role: "", organization: "", start: "", end: "", current: false });
            return ok;
          }}
        >
          <div className="app-form__grid">
            <Field label="Role" required>
              <input className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
            </Field>
            <Field label="Employer" required>
              <input className="input" value={f.organization} onChange={(e) => setF({ ...f, organization: e.target.value })} />
            </Field>
            <Field label="From" hint="2021 or 03/2021">
              <input className="input" inputMode="numeric" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </Field>
            <Field label="To">
              <input className="input" inputMode="numeric" value={f.end} disabled={f.current} onChange={(e) => setF({ ...f, end: e.target.value })} />
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" checked={f.current} onChange={(e) => setF({ ...f, current: e.target.checked })} /> I work here now
          </label>
          {error && <Notice tone="error">{error}</Notice>}
        </AddForm>
      )}
    />
  );
}

export function EducationList({ profile }: { profile: UserProfile | null }) {
  const items = (profile?.education ?? []) as EducationRecord[];
  const [f, setF] = useState({ institution: "", degree: "", field: "", from: "", to: "" });
  return (
    <ListSection
      id="education"
      label="Education"
      items={items}
      field="education"
      profile={profile}
      describe={(x) => `education at ${x.institution}`}
      render={(x) => (
        <>
          <strong>{[x.degree, x.fieldOfStudy && !x.degree?.includes(x.fieldOfStudy) ? x.fieldOfStudy : null].filter(Boolean).join(", ") || "Studies"}</strong> <span className="muted">· {x.institution}</span>
          {(x.startDate || x.completionDate) && (
            <span className="label">
              {" "}
              {year(x.startDate) ?? "…"} — {year(x.completionDate) ?? "now"}
            </span>
          )}
        </>
      )}
      addForm={(add, saving) => (
        <AddForm
          label="Add education"
          saving={saving}
          disabled={!f.institution.trim()}
          onSubmit={async () => {
            const ok = await add({
              institution: f.institution.trim(),
              degree: f.degree.trim() || null,
              fieldOfStudy: f.field.trim() || null,
              startDate: toIsoDate(f.from),
              completionDate: toIsoDate(f.to),
            });
            if (ok) setF({ institution: "", degree: "", field: "", from: "", to: "" });
            return ok;
          }}
        >
          <div className="app-form__grid">
            <Field label="Institution" required>
              <input className="input" value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} />
            </Field>
            <Field label="Degree">
              <input className="input" value={f.degree} placeholder="e.g. BSc" onChange={(e) => setF({ ...f, degree: e.target.value })} />
            </Field>
            <Field label="Field of study">
              <input className="input" value={f.field} onChange={(e) => setF({ ...f, field: e.target.value })} />
            </Field>
            <div className="app-form__grid">
              <Field label="From (year)">
                <input className="input" inputMode="numeric" maxLength={7} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
              </Field>
              <Field label="To (year)">
                <input className="input" inputMode="numeric" maxLength={7} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
              </Field>
            </div>
          </div>
        </AddForm>
      )}
    />
  );
}

export function ProjectList({ profile }: { profile: UserProfile | null }) {
  const items = profile?.projects ?? [];
  const [f, setF] = useState({ name: "", url: "", tech: "", description: "" });
  const [error, setError] = useState<string | null>(null);
  return (
    <ListSection<ProjectRecord>
      id="projects"
      label="Projects"
      items={items}
      field="projects"
      profile={profile}
      describe={(x) => `project ${x.name}`}
      render={(x) => (
        <>
          <strong>{x.url ? <a href={x.url} target="_blank" rel="noreferrer noopener">{x.name}</a> : x.name}</strong>
          {x.technologies.length > 0 && <span className="label"> · {x.technologies.join(", ")}</span>}
          {x.description && <span className="muted profile__entry-desc">{x.description}</span>}
        </>
      )}
      addForm={(add, saving) => (
        <AddForm
          label="Add a project"
          saving={saving}
          disabled={!f.name.trim()}
          onSubmit={async () => {
            setError(null);
            if (f.url && !/^https?:\/\//i.test(f.url.trim())) {
              setError("Links must start with https://");
              return false;
            }
            const ok = await add({ name: f.name.trim(), url: f.url.trim() || null, technologies: list(f.tech), description: f.description.trim() || null });
            if (ok) setF({ name: "", url: "", tech: "", description: "" });
            return ok;
          }}
        >
          <div className="app-form__grid">
            <Field label="Name" required>
              <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label="Link">
              <input className="input" type="url" placeholder="https://" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
            </Field>
            <Field label="Technologies" hint="Comma separated" className="app-form__wide">
              <input className="input" value={f.tech} onChange={(e) => setF({ ...f, tech: e.target.value })} />
            </Field>
            <Field label="What it does, and your part in it" className="app-form__wide">
              <textarea className="input" maxLength={1000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            </Field>
          </div>
          {error && <Notice tone="error">{error}</Notice>}
        </AddForm>
      )}
    />
  );
}

export function AchievementList({ profile }: { profile: UserProfile | null }) {
  const [text, setText] = useState("");
  return (
    <ListSection<{ id?: string; text: string }>
      id="achievements"
      label="Achievements"
      items={(profile?.achievements ?? []).map((text) => ({ text }))}
      field="achievements"
      profile={profile}
      describe={(x) => `achievement ${x.text}`}
      serialize={(xs) => xs.map((x) => x.text)}
      render={(x) => x.text}
      addForm={(add, saving) => (
        <AddForm
          label="Add an achievement"
          saving={saving}
          disabled={!text.trim()}
          onSubmit={async () => {
            // The list is strings on the server.
            const ok = await add(text.trim());
            if (ok) setText("");
            return ok;
          }}
        >
          <Field label="Achievement" hint="An award, a publication, a measurable result.">
            <input className="input" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
        </AddForm>
      )}
    />
  );
}

export function CertificationList({ profile }: { profile: UserProfile | null }) {
  const items = (profile?.certifications ?? []) as Array<{ id: string; name: string; issuingOrganization: string | null; issueDate: string | null }>;
  const [f, setF] = useState({ name: "", issuer: "", year: "" });
  return (
    <ListSection
      id="certifications"
      label="Certifications"
      items={items}
      field="certifications"
      profile={profile}
      describe={(x) => `certification ${x.name}`}
      render={(x) => (
        <>
          <strong>{x.name}</strong>
          {x.issuingOrganization && <span className="muted"> · {x.issuingOrganization}</span>}
          {x.issueDate && <span className="label"> {x.issueDate.slice(0, 4)}</span>}
        </>
      )}
      addForm={(add, saving) => (
        <AddForm
          label="Add a certification"
          saving={saving}
          disabled={!f.name.trim()}
          onSubmit={async () => {
            const ok = await add({ name: f.name.trim(), issuingOrganization: f.issuer.trim() || null, issueDate: toIsoDate(f.year) });
            if (ok) setF({ name: "", issuer: "", year: "" });
            return ok;
          }}
        >
          <div className="app-form__grid">
            <Field label="Certification" required>
              <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label="Issued by">
              <input className="input" value={f.issuer} onChange={(e) => setF({ ...f, issuer: e.target.value })} />
            </Field>
            <Field label="Year">
              <input className="input" inputMode="numeric" maxLength={4} value={f.year} onChange={(e) => setF({ ...f, year: e.target.value })} />
            </Field>
          </div>
        </AddForm>
      )}
    />
  );
}
