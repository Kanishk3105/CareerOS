import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router";
import { Button, ErrorState, Field, LoadingBlock, Notice, SectionRule } from "../../components/ui/primitives";
import { Marquee } from "../../components/ui/Marquee";
import { useToast } from "../../components/feedback/Toasts";
import { userMessage } from "../../services/api/errors";
import type { UserProfile } from "../../types/api";
import { useProfile, useSaveProfile } from "./api";
import { SplitHeadline } from "../../components/experience/motion";
import { ResumePanel } from "../resumes/ResumePanel";
import { useReadiness } from "../insights/api";
import { ReadinessMeter } from "../insights/components";
import { AchievementList, CertificationList, EducationList, ExperienceList, ProjectList } from "./ProfileLists";
import "./profile.css";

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
    email: p?.contact.email ?? "",
    phone: p?.contact.phone ?? "",
    city: p?.location.city ?? "",
    country: p?.location.country ?? "",
    linkedin: p?.links.linkedin ?? "",
    github: p?.links.github ?? "",
    portfolio: p?.links.portfolio ?? "",
    website: p?.links.website ?? "",
    skills: p?.skills.map((s) => s.name).join(", ") ?? "",
    targetRoles: p?.preferences.targetRoles.join(", ") ?? "",
    preferredLocations: p?.preferences.preferredLocations.join(", ") ?? "",
    workArrangement: p?.preferences.workArrangement ?? "",
    salaryPreference: p?.preferences.salaryPreference ?? "",
    relocation: p?.preferences.relocationPreference ?? false,
    interests: p?.interests.join(", ") ?? "",
    newGoal: "",
  };
}

type Form = ReturnType<typeof toForm>;

const URL_FIELDS = ["linkedin", "github", "portfolio", "website"] as const;

function validate(form: Form): string | null {
  for (const key of URL_FIELDS) {
    const v = form[key].trim();
    if (v && !/^https?:\/\/\S+\.\S+/i.test(v)) return `${key === "linkedin" ? "LinkedIn" : key[0]!.toUpperCase() + key.slice(1)} must be a full link starting with https://`;
  }
  if (form.yearsOfExperience.trim() && !/^\d{1,2}(\.\d)?$/.test(form.yearsOfExperience.trim())) return "Years of experience must be a number.";
  return null;
}

export function ProfilePage() {
  const profile = useProfile();
  const readiness = useReadiness();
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

  const set = (key: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const goals = (existing?.careerGoals ?? []) as Array<{ id: string; description: string; status: string }>;

  async function removeGoal(id: string) {
    try {
      await save.mutateAsync({ careerGoals: goals.filter((g) => g.id !== id) });
      notify("Removed goal.");
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = validate(form);
    if (problem) {
      setError(problem);
      return;
    }
    const years = form.yearsOfExperience.trim() === "" ? null : Number(form.yearsOfExperience);
    const current = new Map(existing?.skills.map((s) => [s.name.toLowerCase(), s]) ?? []);
    const body: Record<string, unknown> = {
      displayName: form.displayName.trim(),
      currentRole: form.currentRole.trim() || null,
      professionalSummary: form.professionalSummary.trim() || null,
      yearsOfExperience: years,
      location: { city: form.city.trim() || null, country: form.country.trim() || null },
      contact: { email: form.email.trim() || null, phone: form.phone.trim() || null },
      links: Object.fromEntries(URL_FIELDS.map((k) => [k, form[k].trim() || null])),
      // Keep what the profile already knows about each skill (category, proficiency).
      skills: list(form.skills).map((name) => current.get(name.toLowerCase()) ?? { name }),
      interests: list(form.interests),
      preferences: {
        targetRoles: list(form.targetRoles),
        preferredLocations: list(form.preferredLocations),
        workArrangement: form.workArrangement || null,
        salaryPreference: form.salaryPreference.trim() || null,
        relocationPreference: form.relocation,
      },
    };
    if (form.newGoal.trim()) body.careerGoals = [...goals, { description: form.newGoal.trim(), status: "ACTIVE" }];
    try {
      await save.mutateAsync(body);
      notify(existing ? "Profile saved. Recommendations updated." : "Profile created.");
      setForm((f) => ({ ...f, newGoal: "" }));
    } catch (err) {
      setError(userMessage(err));
    }
  }

  const skills = existing?.skills ?? [];
  const links = existing ? URL_FIELDS.filter((k) => existing.links[k]).map((k) => [k, existing.links[k]!] as const) : [];

  return (
    <div className="profile">
      <header className="profile__head">
        <p className="label">Profile · the source of truth for everything CareerOS does</p>
        <SplitHeadline text={existing ? existing.displayName : "Tell CareerOS who you are."} className="display display-l" />
        {existing && (
          <p className="profile__headline">
            {[existing.currentRole, [existing.location.city, existing.location.country].filter(Boolean).join(", "), existing.yearsOfExperience != null ? `${existing.yearsOfExperience} years` : null]
              .filter(Boolean)
              .join(" · ") || <span className="muted">Add your role and location below.</span>}
          </p>
        )}
        {links.length > 0 && (
          <ul className="profile__links">
            {links.map(([k, url]) => (
              <li key={k}>
                <a href={url} target="_blank" rel="noreferrer noopener" className="label label--paper">
                  {k} ↗
                </a>
              </li>
            ))}
          </ul>
        )}
        {skills.length > 0 && <Marquee label={`Your skills (${skills.length})`} items={skills} getKey={(s) => s.name} render={(s) => <span className="skill-chip">{s.name}</span>} />}
        {!existing && (
          <Notice tone="ok">
            Fastest start: upload your resume below — CareerOS reads it, you review, and your profile fills itself. Or type the basics yourself.
          </Notice>
        )}
      </header>

      <div className="profile__cols">
        <div className="profile__main">
          <section id="resume" aria-labelledby="resume-heading" className="stack profile__section" style={{ gap: 16 }}>
            <SectionRule id="resume-heading" label="Resume" />
            <ResumePanel />
          </section>

          <form className="profile__form" onSubmit={onSubmit} noValidate>
            <section id="identity" aria-labelledby="identity-heading" className="stack profile__section" style={{ gap: 18 }}>
              <SectionRule id="identity-heading" label="Identity" />
              <div className="app-form__grid">
                <Field label="Name" required>
                  <input className="input" autoComplete="name" value={form.displayName} maxLength={100} onChange={set("displayName")} />
                </Field>
                <Field label="Current role or headline">
                  <input className="input" autoComplete="organization-title" value={form.currentRole} onChange={set("currentRole")} />
                </Field>
                <Field label="Years of experience" hint="Matching compares it with each posting's minimum.">
                  <input className="input" inputMode="decimal" value={form.yearsOfExperience} onChange={set("yearsOfExperience")} />
                </Field>
                <div />
                <Field label="Professional summary" className="app-form__wide">
                  <textarea className="input" maxLength={2000} value={form.professionalSummary} onChange={set("professionalSummary")} />
                </Field>
              </div>
            </section>

            <section id="contact" aria-labelledby="contact-heading" className="stack profile__section" style={{ gap: 18 }}>
              <SectionRule id="contact-heading" label="Contact & location" />
              <div className="app-form__grid">
                <Field label="Email for applications" hint="Leave empty to use your account email.">
                  <input className="input" type="email" autoComplete="email" value={form.email} onChange={set("email")} />
                </Field>
                <Field label="Phone">
                  <input className="input" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} />
                </Field>
                <Field label="City">
                  <input className="input" autoComplete="address-level2" value={form.city} onChange={set("city")} />
                </Field>
                <Field label="Country">
                  <input className="input" autoComplete="country-name" value={form.country} onChange={set("country")} />
                </Field>
              </div>
            </section>

            <section id="links" aria-labelledby="links-heading" className="stack profile__section" style={{ gap: 18 }}>
              <SectionRule id="links-heading" label="Links" />
              <div className="app-form__grid">
                <Field label="LinkedIn">
                  <input className="input" type="url" placeholder="https://linkedin.com/in/…" value={form.linkedin} onChange={set("linkedin")} />
                </Field>
                <Field label="GitHub">
                  <input className="input" type="url" placeholder="https://github.com/…" value={form.github} onChange={set("github")} />
                </Field>
                <Field label="Portfolio">
                  <input className="input" type="url" placeholder="https://" value={form.portfolio} onChange={set("portfolio")} />
                </Field>
                <Field label="Website">
                  <input className="input" type="url" placeholder="https://" value={form.website} onChange={set("website")} />
                </Field>
              </div>
            </section>

            <section id="skills" aria-labelledby="skills-heading" className="stack profile__section" style={{ gap: 18 }}>
              <SectionRule id="skills-heading" label="Skills & technologies" meta={skills.length ? String(skills.length) : undefined} />
              <Field label="Skills" hint="Comma separated. Skills carry most of every match score — common spellings (Postgres, K8s) are recognised.">
                <textarea className="input input--short" value={form.skills} onChange={set("skills")} />
              </Field>
              <Field label="Interests" hint="What you want to grow into — e.g. LLM evaluation, distributed systems. Used for skill-building suggestions.">
                <input className="input" value={form.interests} onChange={set("interests")} />
              </Field>
            </section>

            <section id="direction" aria-labelledby="direction-heading" className="stack profile__section" style={{ gap: 18 }}>
              <SectionRule id="direction-heading" label="Direction & preferences" />
              <div className="app-form__grid">
                <Field label="Target roles" hint="Comma separated, e.g. Platform Engineer, SRE" className="app-form__wide">
                  <input className="input" value={form.targetRoles} onChange={set("targetRoles")} />
                </Field>
                <Field label="Preferred locations" hint="Comma separated cities">
                  <input className="input" value={form.preferredLocations} onChange={set("preferredLocations")} />
                </Field>
                <Field label="Work mode">
                  <select className="input" value={form.workArrangement} onChange={set("workArrangement")}>
                    <option value="">No preference</option>
                    <option value="REMOTE">Remote only</option>
                    <option value="HYBRID">Hybrid</option>
                    <option value="ONSITE">On-site</option>
                  </select>
                </Field>
                <Field label="Salary expectations" hint="Private. Never sent unless you confirm it in an application.">
                  <input className="input" placeholder="e.g. €85,000 per year" value={form.salaryPreference} onChange={set("salaryPreference")} />
                </Field>
                <div className="field">
                  <span className="field__label label">Relocation</span>
                  <label className="check">
                    <input type="checkbox" checked={form.relocation} onChange={(e) => setForm((f) => ({ ...f, relocation: e.target.checked }))} /> Open to relocating
                  </label>
                </div>
              </div>
              {goals.length > 0 && (
                <ul className="profile__exp" aria-label="Career goals">
                  {goals.map((g) => (
                    <li key={g.id} className="profile__entry">
                      <span>
                        {g.description} <span className="label">{g.status.toLowerCase()}</span>
                      </span>
                      <Button type="button" variant="quiet" size="s" onClick={() => void removeGoal(g.id)} aria-label={`Remove goal: ${g.description}`}>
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

            {error && <Notice tone="error">{error}</Notice>}
            <div className="profile__save">
              <Button type="submit" variant="signal" size="l" loading={save.isPending} disabled={!form.displayName.trim()}>
                {existing ? "Save profile" : "Create profile"}
              </Button>
              <span className="muted">Saving updates your matches and recommendations straight away.</span>
            </div>
          </form>

          <ExperienceList profile={existing} />
          <EducationList profile={existing} />
          <ProjectList profile={existing} />
          <CertificationList profile={existing} />
          <AchievementList profile={existing} />
        </div>

        <aside className="profile__aside" aria-label="Readiness">
          <SectionRule label="Readiness" as="h2" />
          {readiness.data ? (
            <>
              <ReadinessMeter readiness={readiness.data.profile} label="Career understanding" />
              <ReadinessMeter readiness={readiness.data.application} label="Ready to apply" />
              <p className="muted profile__note">
                Each bar is one check on your real data — no estimates. <Link to="/app/recommendations">See what they unlock →</Link>
              </p>
            </>
          ) : readiness.isError ? (
            <ErrorState message={userMessage(readiness.error)} onRetry={() => readiness.refetch()} />
          ) : (
            <LoadingBlock label="Checking readiness" />
          )}
        </aside>
      </div>
    </div>
  );
}
