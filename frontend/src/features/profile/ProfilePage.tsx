import { FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Button, ErrorState, Field, LoadingBlock, Notice, SectionRule } from "../../components/ui/primitives";
import { useToast } from "../../components/feedback/Toasts";
import { userMessage } from "../../services/api/errors";
import type { UserProfile } from "../../types/api";
import { useProfile, useSaveProfile } from "./api";
import { SplitHeadline } from "../../components/experience/motion";
import "./profile.css";

const SECTION_LABEL: Record<string, string> = {
  displayName: "Name",
  professionalSummary: "Professional summary",
  currentRole: "Current role",
  skills: "Skills",
  educationOrExperience: "Experience or education",
  careerGoals: "Career goals",
  targetRoles: "Target roles",
  location: "Country",
};

const list = (raw: string) =>
  raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

function toForm(p: UserProfile | null) {
  return {
    displayName: p?.displayName ?? "",
    currentRole: p?.currentRole ?? "",
    professionalSummary: p?.professionalSummary ?? "",
    yearsOfExperience: p?.yearsOfExperience?.toString() ?? "",
    city: p?.location.city ?? "",
    country: p?.location.country ?? "",
    skills: p?.skills.map((s) => s.name).join(", ") ?? "",
    targetRoles: p?.preferences.targetRoles.join(", ") ?? "",
    workArrangement: p?.preferences.workArrangement ?? "",
    newOrg: "",
    newRole: "",
    newGoal: "",
    newSchool: "",
    newDegree: "",
    newField: "",
    newFrom: "",
    newTo: "",
  };
}

export function ProfilePage() {
  const profile = useProfile();
  const [params] = useSearchParams();
  const existing = profile.data?.data ?? null;
  const save = useSaveProfile(existing !== null);
  const { notify } = useToast();
  const [form, setForm] = useState(() => toForm(null));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile.data !== undefined) setForm(toForm(profile.data?.data ?? null));
  }, [profile.data]);

  if (profile.isPending) return <LoadingBlock label="Loading profile" />;
  if (profile.isError) return <ErrorState message={userMessage(profile.error)} onRetry={() => profile.refetch()} />;

  const completeness = profile.data?.meta.completeness;
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const experience = (existing?.experience ?? []) as Array<{ id: string; organization: string; role: string; current?: boolean }>;
  const goals = (existing?.careerGoals ?? []) as Array<{ id: string; description: string; status: string }>;
  const education = (existing?.education ?? []) as Array<{
    id: string;
    institution: string;
    degree: string | null;
    fieldOfStudy: string | null;
    startDate: string | null;
    completionDate: string | null;
  }>;
  const year = (iso: string | null) => (iso ? iso.slice(0, 4) : null);

  /** Removing an entry saves immediately: lists are replaced as a whole on the server. */
  async function removeEntry(field: "education" | "experience" | "careerGoals", id: string, label: string) {
    const current = field === "education" ? education : field === "experience" ? experience : goals;
    try {
      await save.mutateAsync({ [field]: current.filter((x) => x.id !== id) });
      notify(`Removed ${label}.`);
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const years = form.yearsOfExperience.trim() === "" ? null : Number(form.yearsOfExperience);
    const body: Record<string, unknown> = {
      displayName: form.displayName.trim(),
      currentRole: form.currentRole.trim() || null,
      professionalSummary: form.professionalSummary.trim() || null,
      yearsOfExperience: years,
      location: { city: form.city.trim() || null, country: form.country.trim() || null },
      skills: list(form.skills).map((name) => ({ name })),
      preferences: { targetRoles: list(form.targetRoles), workArrangement: form.workArrangement || null },
    };
    if (form.newOrg.trim() && form.newRole.trim()) {
      body.experience = [...experience, { organization: form.newOrg.trim(), role: form.newRole.trim(), current: true }];
    }
    if (form.newSchool.trim()) {
      const from = form.newFrom.trim();
      const to = form.newTo.trim();
      body.education = [
        ...education,
        {
          institution: form.newSchool.trim(),
          degree: form.newDegree.trim() || null,
          fieldOfStudy: form.newField.trim() || null,
          startDate: /^d{4}$/.test(from) ? `${from}-09-01` : null,
          completionDate: /^d{4}$/.test(to) ? `${to}-06-30` : null,
        },
      ];
    }
    if (form.newGoal.trim()) {
      body.careerGoals = [...goals, { description: form.newGoal.trim(), status: "ACTIVE" }];
    }
    try {
      await save.mutateAsync(body);
      notify(existing ? "Profile saved." : "Profile created.");
      setForm((f) => ({ ...f, newOrg: "", newRole: "", newGoal: "", newSchool: "", newDegree: "", newField: "", newFrom: "", newTo: "" }));
    } catch (err) {
      setError(userMessage(err));
    }
  }

  return (
    <div className="profile">
      <header className="profile__head">
        <p className="label">Master profile</p>
        <SplitHeadline text={existing ? existing.displayName : "Tell CareerOS who you are."} className="display display-l" />
        {params.get("welcome") && !existing && (
          <Notice tone="ok">Welcome to CareerOS. Start with the basics — everything else builds on your profile.</Notice>
        )}
      </header>

      <div className="profile__cols">
        <form className="profile__form" onSubmit={onSubmit} noValidate>
          <section aria-labelledby="basics-heading" className="stack" style={{ gap: 18 }}>
            <SectionRule id="basics-heading" label="Basics" />
            <div className="app-form__grid">
              <Field label="Display name" required>
                <input className="input" value={form.displayName} maxLength={100} onChange={set("displayName")} />
              </Field>
              <Field label="Current role">
                <input className="input" value={form.currentRole} onChange={set("currentRole")} />
              </Field>
              <Field label="Years of experience">
                <input className="input" type="number" min={0} max={80} inputMode="numeric" value={form.yearsOfExperience} onChange={set("yearsOfExperience")} />
              </Field>
              <Field label="Work arrangement">
                <select className="input" value={form.workArrangement} onChange={set("workArrangement")}>
                  <option value="">No preference</option>
                  <option value="REMOTE">Remote</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="ONSITE">On-site</option>
                </select>
              </Field>
              <Field label="City">
                <input className="input" value={form.city} onChange={set("city")} />
              </Field>
              <Field label="Country">
                <input className="input" value={form.country} onChange={set("country")} />
              </Field>
              <Field label="Professional summary" className="app-form__wide">
                <textarea className="input" maxLength={2000} value={form.professionalSummary} onChange={set("professionalSummary")} />
              </Field>
            </div>
          </section>

          <section aria-labelledby="direction-heading" className="stack" style={{ gap: 18 }}>
            <SectionRule id="direction-heading" label="Skills & direction" />
            <Field label="Skills" hint="Comma separated. Used by job matching.">
              <input className="input" value={form.skills} onChange={set("skills")} />
            </Field>
            <Field label="Target roles" hint="Comma separated, e.g. Backend Engineer, Platform Engineer">
              <input className="input" value={form.targetRoles} onChange={set("targetRoles")} />
            </Field>
            {goals.length > 0 && (
              <ul className="profile__exp" aria-label="Career goals">
                {goals.map((g) => (
                  <li key={g.id} className="profile__entry">
                    <span>
                      {g.description} <span className="label">{g.status.toLowerCase()}</span>
                    </span>
                    <Button type="button" variant="quiet" size="s" onClick={() => void removeEntry("careerGoals", g.id, "goal")} aria-label={`Remove goal: ${g.description}`}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <Field label={goals.length ? "Add a career goal" : "Career goal"} hint="Where you want your career to go next.">
              <input className="input" value={form.newGoal} maxLength={500} onChange={set("newGoal")} />
            </Field>
          </section>

          <section aria-labelledby="education-heading" className="stack" style={{ gap: 18 }}>
            <SectionRule id="education-heading" label="Education" meta={String(education.length).padStart(2, "0")} />
            {education.length > 0 && (
              <ul className="profile__exp">
                {education.map((x) => (
                  <li key={x.id} className="profile__entry">
                    <span>
                      <strong>{[x.degree, x.fieldOfStudy].filter(Boolean).join(", ") || "Studies"}</strong> <span className="muted">· {x.institution}</span>
                      {(x.startDate || x.completionDate) && (
                        <span className="label">
                          {" "}
                          {year(x.startDate) ?? "…"} — {year(x.completionDate) ?? "now"}
                        </span>
                      )}
                    </span>
                    <Button type="button" variant="quiet" size="s" onClick={() => void removeEntry("education", x.id, "education entry")} aria-label={`Remove education at ${x.institution}`}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="app-form__grid">
              <Field label="Add institution">
                <input className="input" value={form.newSchool} onChange={set("newSchool")} />
              </Field>
              <Field label="Degree">
                <input className="input" value={form.newDegree} placeholder="e.g. BSc" onChange={set("newDegree")} />
              </Field>
              <Field label="Field of study">
                <input className="input" value={form.newField} onChange={set("newField")} />
              </Field>
              <div className="app-form__grid">
                <Field label="From (year)">
                  <input className="input" inputMode="numeric" maxLength={4} value={form.newFrom} onChange={set("newFrom")} />
                </Field>
                <Field label="To (year)">
                  <input className="input" inputMode="numeric" maxLength={4} value={form.newTo} onChange={set("newTo")} />
                </Field>
              </div>
            </div>
          </section>

          <section aria-labelledby="experience-heading" className="stack" style={{ gap: 18 }}>
            <SectionRule id="experience-heading" label="Experience" meta={String(experience.length).padStart(2, "0")} />
            {experience.length > 0 && (
              <ul className="profile__exp">
                {experience.map((x) => (
                  <li key={x.id} className="profile__entry">
                    <span>
                      <strong>{x.role}</strong> <span className="muted">· {x.organization}</span>
                      {x.current && <span className="label signal"> Current</span>}
                    </span>
                    <Button type="button" variant="quiet" size="s" onClick={() => void removeEntry("experience", x.id, "role")} aria-label={`Remove ${x.role} at ${x.organization}`}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="app-form__grid">
              <Field label="Add organisation">
                <input className="input" value={form.newOrg} onChange={set("newOrg")} />
              </Field>
              <Field label="Role there">
                <input className="input" value={form.newRole} onChange={set("newRole")} />
              </Field>
            </div>
          </section>

          {error && <Notice tone="error">{error}</Notice>}
          <div>
            <Button type="submit" variant="signal" size="l" loading={save.isPending} disabled={!form.displayName.trim()}>
              {existing ? "Save profile" : "Create profile"}
            </Button>
          </div>
        </form>

        <aside className="profile__aside" aria-labelledby="complete-heading">
          <SectionRule id="complete-heading" label="Completeness" as="h2" />
          {completeness ? (
            <>
              <p className="num profile__pct">{completeness.percentage}%</p>
              <div className="meter-bar" role="progressbar" aria-valuenow={completeness.percentage} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
                <span style={{ width: `${completeness.percentage}%` }} />
              </div>
              {completeness.missingSections.length > 0 ? (
                <>
                  <p className="label">Still missing</p>
                  <ul className="profile__missing">
                    {completeness.missingSections.map((s) => (
                      <li key={s}>{SECTION_LABEL[s] ?? s}</li>
                    ))}
                  </ul>
                  <p className="muted profile__note">Everything listed can be filled in on this page.</p>
                </>
              ) : (
                <p className="signal">Complete. Matching has everything it needs.</p>
              )}
            </>
          ) : (
            <p className="muted">Create your profile to see how complete it is.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
