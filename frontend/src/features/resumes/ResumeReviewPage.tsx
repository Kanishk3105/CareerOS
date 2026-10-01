import { ReactNode, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Button, ButtonLink, EmptyState, ErrorState, LoadingBlock, Notice, SectionRule } from "../../components/ui/primitives";
import { SplitHeadline } from "../../components/experience/motion";
import { useToast } from "../../components/feedback/Toasts";
import { ApiError, userMessage } from "../../services/api/errors";
import type { ExtractedEducation, ExtractedExperience, ExtractedProject, ResumeExtraction, UserProfile } from "../../types/api";
import { formatDate } from "../../utils/format";
import { useProfile } from "../profile/api";
import { ApplyResumeResult, formatBytes, useApplyResume, useResume } from "./api";
import "./resumes.css";

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

interface Scalar {
  key: string;
  label: string;
  value: string;
  use: boolean;
  evidence: string;
  current: string | null;
}

function splitLocation(value: string): { city: string | null; country: string | null } {
  const i = value.lastIndexOf(",");
  if (value.trim().toLowerCase() === "remote" || i < 0) return { city: null, country: value.trim() || null };
  return { city: value.slice(0, i).trim() || null, country: value.slice(i + 1).trim() || null };
}

/** Initial review state: everything the resume says, pre-selected only where it wouldn't overwrite something the profile already has. */
function initialScalars(x: ResumeExtraction, p: UserProfile | null): Scalar[] {
  const rows: Array<[string, string, { value: string; evidence: string } | null, string | null]> = [
    ["displayName", "Name", x.name, p?.displayName || null],
    ["currentRole", "Current role / headline", x.headline, p?.currentRole ?? null],
    ["email", "Contact email", x.email, p?.contact.email ?? null],
    ["phone", "Phone", x.phone, p?.contact.phone ?? null],
    ["location", "Location", x.location, p ? [p.location.city, p.location.country].filter(Boolean).join(", ") || null : null],
    ["linkedin", "LinkedIn", x.links.linkedin, p?.links.linkedin ?? null],
    ["github", "GitHub", x.links.github, p?.links.github ?? null],
    ["portfolio", "Portfolio / website", x.links.portfolio, p?.links.portfolio ?? null],
    ["summary", "Professional summary", x.summary, p?.professionalSummary ?? null],
    [
      "yearsOfExperience",
      "Years of experience",
      x.yearsOfExperience !== null ? { value: String(x.yearsOfExperience), evidence: "Worked out from the dates of the roles below" } : null,
      p?.yearsOfExperience != null ? String(p.yearsOfExperience) : null,
    ],
  ];
  return rows
    .filter((r): r is [string, string, { value: string; evidence: string }, string | null] => r[2] !== null)
    .map(([key, label, found, current]) => ({ key, label, value: found.value, evidence: found.evidence, current, use: !current || norm(current) === norm(found.value) ? !current : false }));
}

type Item<T> = T & { use: boolean; inProfile: boolean };

function Evidence({ children }: { children: ReactNode }) {
  return (
    <p className="evidence">
      <span className="label">From your resume</span> <q>{children}</q>
    </p>
  );
}

function UseToggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className={`use-toggle ${checked ? "is-on" : ""}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="visually-hidden">{label}</span>
      <span aria-hidden="true" className="use-toggle__box" />
    </label>
  );
}

function Done({ result }: { result: ApplyResumeResult }) {
  const added = Object.entries(result.added);
  const [params] = useSearchParams();
  const fromSetup = params.get("from") === "welcome";
  return (
    <div className="review-done">
      <p className="label signal">Saved to your profile</p>
      <p className="display display-m">Your profile now reflects this resume.</p>
      <ul className="review-done__list">
        {result.updatedFields.length > 0 && <li>Updated: {result.updatedFields.join(", ")}</li>}
        {added.map(([k, n]) => (
          <li key={k}>
            Added {n} {k}
          </li>
        ))}
        {added.length === 0 && result.updatedFields.length === 0 && <li>Nothing new — your profile already had all of it.</li>}
      </ul>
      <div className="row wrap">
        {fromSetup && (
          <ButtonLink to="/app/welcome" variant="signal" cursorLabel="Next">
            Continue setup
          </ButtonLink>
        )}
        <ButtonLink to="/app/recommendations" variant={fromSetup ? "ghost" : "signal"} cursorLabel="See">
          See roles that fit
        </ButtonLink>
        <ButtonLink to="/app/profile" variant="ghost">
          Open profile
        </ButtonLink>
      </div>
    </div>
  );
}

export function ResumeReviewPage() {
  const { resumeId = "" } = useParams();
  const detail = useResume(resumeId);
  const profile = useProfile();
  // Held here, not in <Review>: saving bumps the resume version, which remounts the review.
  const [result, setResult] = useState<ApplyResumeResult | null>(null);
  if (result) return <Done result={result} />;
  if (detail.isPending || profile.isPending) return <LoadingBlock label="Loading what CareerOS read" />;
  if (detail.isError) {
    return detail.error instanceof ApiError && detail.error.kind === "not_found" ? (
      <EmptyState title="This resume isn't here." body="It may have been deleted." action={<Link to="/app/profile#resume">Back to your resumes</Link>} />
    ) : (
      <ErrorState message={userMessage(detail.error)} onRetry={() => detail.refetch()} />
    );
  }
  // Keyed so the review state resets if the resume or profile changes underneath.
  return <Review key={`${detail.data.resume.id}:${detail.data.resume.version}`} data={detail.data} profile={profile.data?.data ?? null} onSaved={setResult} />;
}

function Review({ data, profile, onSaved }: { data: NonNullable<ReturnType<typeof useResume>["data"]>; profile: UserProfile | null; onSaved: (r: ApplyResumeResult) => void }) {
  const { resume, text } = data;
  const x = resume.extraction;
  const apply = useApplyResume(resume.id);
  const { notify } = useToast();
  const has = useMemo(() => {
    const exp = new Set((profile?.experience as Array<{ organization: string; role: string }> | undefined)?.map((e) => `${norm(e.organization)}|${norm(e.role)}`));
    const edu = new Set((profile?.education as Array<{ institution: string; degree: string | null }> | undefined)?.map((e) => `${norm(e.institution)}|${norm(e.degree)}`));
    return {
      skill: new Set(profile?.skills.map((s) => norm(s.name))),
      exp,
      edu,
      project: new Set(profile?.projects.map((p) => norm(p.name))),
      cert: new Set((profile?.certifications as Array<{ name: string }> | undefined)?.map((c) => norm(c.name))),
      ach: new Set(profile?.achievements.map(norm)),
    };
  }, [profile]);

  const [scalars, setScalars] = useState<Scalar[]>(() => (x ? initialScalars(x, profile) : []));
  const [skills, setSkills] = useState(() => (x?.skills ?? []).map((s) => ({ ...s, inProfile: has.skill.has(norm(s.value)), use: !has.skill.has(norm(s.value)) })));
  const [experience, setExperience] = useState<Array<Item<ExtractedExperience>>>(() =>
    (x?.experience ?? []).map((e) => {
      const inProfile = has.exp.has(`${norm(e.organization)}|${norm(e.role)}`);
      return { ...e, inProfile, use: !inProfile && !!(e.role && e.organization) };
    })
  );
  const [education, setEducation] = useState<Array<Item<ExtractedEducation>>>(() =>
    (x?.education ?? []).map((e) => {
      const inProfile = has.edu.has(`${norm(e.institution)}|${norm(e.degree)}`);
      return { ...e, inProfile, use: !inProfile && !!e.institution };
    })
  );
  const [projects, setProjects] = useState<Array<Item<ExtractedProject>>>(() => (x?.projects ?? []).map((p) => ({ ...p, inProfile: has.project.has(norm(p.name)), use: !has.project.has(norm(p.name)) })));
  const [certs, setCerts] = useState(() => (x?.certifications ?? []).map((c) => ({ ...c, inProfile: has.cert.has(norm(c.value)), use: !has.cert.has(norm(c.value)) })));
  const [achievements, setAchievements] = useState(() => (x?.achievements ?? []).map((a) => ({ ...a, inProfile: has.ach.has(norm(a.value)), use: !has.ach.has(norm(a.value)) })));

  if (!x) {
    return (
      <div className="review">
        <header className="review__head">
          <p className="label">Resume · {resume.fileName}</p>
          <SplitHeadline text="CareerOS couldn't read this one." className="display display-l" />
        </header>
        <Notice tone="warn">
          {resume.extractionStatus === "NO_TEXT"
            ? "The file has no text layer — it's probably a scanned image. Export a text-based PDF or a .docx from your editor and upload that instead."
            : "The file couldn't be opened. It may be damaged or password-protected."}
        </Notice>
        <ButtonLink to="/app/profile#resume" variant="ghost">
          Back to your resumes
        </ButtonLink>
      </div>
    );
  }

  const setScalar = (key: string, patch: Partial<Scalar>) => setScalars((s) => s.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const chosen = [
    scalars.filter((s) => s.use).length,
    skills.filter((s) => s.use).length,
    experience.filter((e) => e.use).length,
    education.filter((e) => e.use).length,
    projects.filter((p) => p.use).length,
    certs.filter((c) => c.use).length,
    achievements.filter((a) => a.use).length,
  ].reduce((a, b) => a + b, 0);

  const nameRow = scalars.find((s) => s.key === "displayName");
  const needsName = !profile && !(nameRow?.use && nameRow.value.trim());

  async function save() {
    const p: Record<string, unknown> = {};
    const s = Object.fromEntries(scalars.filter((r) => r.use && r.value.trim()).map((r) => [r.key, r.value.trim()]));
    if (s.displayName) p.displayName = s.displayName;
    if (s.currentRole) p.currentRole = s.currentRole;
    if (s.summary) p.professionalSummary = s.summary;
    if (s.yearsOfExperience) p.yearsOfExperience = Number(s.yearsOfExperience);
    if (s.email || s.phone) p.contact = { ...(s.email ? { email: s.email } : {}), ...(s.phone ? { phone: s.phone } : {}) };
    if (s.linkedin || s.github || s.portfolio) p.links = { ...(s.linkedin ? { linkedin: s.linkedin } : {}), ...(s.github ? { github: s.github } : {}), ...(s.portfolio ? { portfolio: s.portfolio } : {}) };
    if (s.location) p.location = splitLocation(s.location);
    const pickedSkills = skills.filter((k) => k.use).map((k) => k.value);
    if (pickedSkills.length) p.skills = pickedSkills;
    const exp = experience.filter((e) => e.use && e.role?.trim() && e.organization?.trim());
    if (exp.length) {
      p.experience = exp.map((e) => ({
        role: e.role!.trim(),
        organization: e.organization!.trim(),
        startDate: e.startDate,
        endDate: e.current ? null : e.endDate,
        current: e.current,
        responsibilities: e.bullets,
      }));
    }
    const edu = education.filter((e) => e.use && e.institution?.trim());
    if (edu.length) p.education = edu.map((e) => ({ institution: e.institution!.trim(), degree: e.degree, fieldOfStudy: e.fieldOfStudy, startDate: e.startDate, completionDate: e.completionDate }));
    const proj = projects.filter((x) => x.use && x.name.trim());
    if (proj.length) p.projects = proj.map((x) => ({ name: x.name.trim(), description: x.description, url: x.url, technologies: x.technologies }));
    const cert = certs.filter((c) => c.use);
    if (cert.length) p.certifications = cert.map((c) => ({ name: c.value }));
    const ach = achievements.filter((a) => a.use);
    if (ach.length) p.achievements = ach.map((a) => a.value);
    try {
      onSaved(await apply.mutateAsync({ version: resume.version, profile: p }));
      notify("Saved to your profile.");
    } catch (err) {
      notify(userMessage(err), "error");
    }
  }

  return (
    <div className="review">
      <header className="review__head">
        <nav aria-label="Breadcrumb" className="label">
          <Link to="/app/profile#resume" viewTransition>
            Profile
          </Link>{" "}
          / Resume review
        </nav>
        <SplitHeadline text="Here's what CareerOS read." accent={["read."]} className="display display-l" />
        <p className="lede">
          Keep what's right, fix what isn't, untick what you don't want. Nothing reaches your profile until you save — and every value shows the line it came from.
        </p>
        <p className="label">
          {resume.label} · {resume.fileType} · {formatBytes(resume.sizeBytes)} · uploaded {formatDate(resume.createdAt)} · {x.sectionsFound.length} sections recognised
        </p>
        {x.warnings.length > 0 && (
          <Notice tone="warn">
            <ul className="review__warnings">
              {x.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Notice>
        )}
        {resume.reviewStatus === "APPLIED" && <Notice tone="ok">You reviewed this resume {formatDate(resume.appliedToProfileAt)}. Saving again only adds what's new.</Notice>}
      </header>

      {scalars.length > 0 && (
        <section aria-labelledby="rv-identity" className="review__section">
          <SectionRule id="rv-identity" label="About you" meta={`${scalars.length} found`} />
          <ul className="review__rows">
            {scalars.map((r) => (
              <li key={r.key} className={`review-row ${r.use ? "is-on" : ""}`}>
                <UseToggle checked={r.use} onChange={(use) => setScalar(r.key, { use })} label={`Save ${r.label}`} />
                <div className="review-row__body">
                  <label className="label" htmlFor={`rv-${r.key}`}>
                    {r.label}
                  </label>
                  {r.key === "summary" ? (
                    <textarea id={`rv-${r.key}`} className="input" value={r.value} maxLength={2000} onChange={(e) => setScalar(r.key, { value: e.target.value, use: true })} />
                  ) : (
                    <input id={`rv-${r.key}`} className="input" value={r.value} inputMode={r.key === "yearsOfExperience" ? "decimal" : undefined} onChange={(e) => setScalar(r.key, { value: e.target.value, use: true })} />
                  )}
                  <Evidence>{r.evidence}</Evidence>
                  {r.current && norm(r.current) !== norm(r.value) && (
                    <p className="review-row__current">
                      <span className="label">Your profile has</span> {r.current} {r.use ? <span className="signal">— will be replaced</span> : <span className="muted">— kept</span>}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {skills.length > 0 && (
        <section aria-labelledby="rv-skills" className="review__section">
          <SectionRule id="rv-skills" label="Skills" meta={`${skills.filter((s) => s.use).length} of ${skills.length} selected`} />
          <ul className="skill-picks" aria-label="Skills found in your resume">
            {skills.map((s, i) => (
              <li key={s.value}>
                <label className={`skill-pick ${s.use ? "is-on" : ""} ${s.inProfile ? "is-known" : ""}`} title={`From: ${s.evidence}`}>
                  <input type="checkbox" checked={s.use || s.inProfile} disabled={s.inProfile} onChange={(e) => setSkills((all) => all.map((k, j) => (j === i ? { ...k, use: e.target.checked } : k)))} />
                  <span>{s.value}</span>
                  {s.inProfile && <span className="visually-hidden">(already in your profile)</span>}
                </label>
              </li>
            ))}
          </ul>
          <p className="muted review__hint">Greyed skills are already on your profile. Hover a skill to see the line it came from.</p>
        </section>
      )}

      {experience.length > 0 && (
        <section aria-labelledby="rv-exp" className="review__section">
          <SectionRule id="rv-exp" label="Experience" meta={`${experience.length} roles`} />
          <ul className="review__rows">
            {experience.map((e, i) => {
              const set = (patch: Partial<Item<ExtractedExperience>>) => setExperience((all) => all.map((x2, j) => (j === i ? { ...x2, ...patch } : x2)));
              return (
                <li key={i} className={`review-row ${e.use ? "is-on" : ""}`}>
                  <UseToggle checked={e.use} disabled={e.inProfile} onChange={(use) => set({ use })} label={`Save role ${e.role ?? ""} at ${e.organization ?? ""}`} />
                  <div className="review-row__body">
                    {e.inProfile && <p className="label">Already on your profile</p>}
                    {e.uncertain && !e.inProfile && (
                      <p className="review-row__warn">
                        CareerOS wasn't sure which part is the role and which the employer.{" "}
                        <button type="button" className="link-button" onClick={() => set({ role: e.organization, organization: e.role })}>
                          Swap them
                        </button>
                      </p>
                    )}
                    <div className="app-form__grid">
                      <div className="field">
                        <label className="label" htmlFor={`rv-exp-role-${i}`}>
                          Role
                        </label>
                        <input id={`rv-exp-role-${i}`} className="input" value={e.role ?? ""} onChange={(ev) => set({ role: ev.target.value })} />
                      </div>
                      <div className="field">
                        <label className="label" htmlFor={`rv-exp-org-${i}`}>
                          Employer
                        </label>
                        <input id={`rv-exp-org-${i}`} className="input" value={e.organization ?? ""} onChange={(ev) => set({ organization: ev.target.value })} />
                      </div>
                    </div>
                    <p className="label">
                      {e.startDate ?? "?"} — {e.current ? "present" : e.endDate ?? "?"}
                      {e.bullets.length > 0 && ` · ${e.bullets.length} highlight${e.bullets.length === 1 ? "" : "s"}`}
                    </p>
                    <Evidence>{e.evidence}</Evidence>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {education.length > 0 && (
        <section aria-labelledby="rv-edu" className="review__section">
          <SectionRule id="rv-edu" label="Education" meta={`${education.length}`} />
          <ul className="review__rows">
            {education.map((e, i) => {
              const set = (patch: Partial<Item<ExtractedEducation>>) => setEducation((all) => all.map((x2, j) => (j === i ? { ...x2, ...patch } : x2)));
              return (
                <li key={i} className={`review-row ${e.use ? "is-on" : ""}`}>
                  <UseToggle checked={e.use} disabled={e.inProfile} onChange={(use) => set({ use })} label={`Save education at ${e.institution ?? ""}`} />
                  <div className="review-row__body">
                    {e.inProfile && <p className="label">Already on your profile</p>}
                    <div className="app-form__grid">
                      <div className="field">
                        <label className="label" htmlFor={`rv-edu-inst-${i}`}>
                          Institution
                        </label>
                        <input id={`rv-edu-inst-${i}`} className="input" value={e.institution ?? ""} onChange={(ev) => set({ institution: ev.target.value })} />
                      </div>
                      <div className="field">
                        <label className="label" htmlFor={`rv-edu-deg-${i}`}>
                          Degree
                        </label>
                        <input id={`rv-edu-deg-${i}`} className="input" value={e.degree ?? ""} onChange={(ev) => set({ degree: ev.target.value || null })} />
                      </div>
                    </div>
                    <p className="label">
                      {e.startDate ?? ""}
                      {e.startDate || e.completionDate ? " — " : ""}
                      {e.completionDate ?? ""}
                    </p>
                    <Evidence>{e.evidence}</Evidence>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {projects.length > 0 && (
        <section aria-labelledby="rv-proj" className="review__section">
          <SectionRule id="rv-proj" label="Projects" meta={`${projects.length}`} />
          <ul className="review__rows">
            {projects.map((p, i) => (
              <li key={i} className={`review-row ${p.use ? "is-on" : ""}`}>
                <UseToggle checked={p.use} disabled={p.inProfile} onChange={(use) => setProjects((all) => all.map((x2, j) => (j === i ? { ...x2, use } : x2)))} label={`Save project ${p.name}`} />
                <div className="review-row__body">
                  <p className="review-row__title">
                    {p.name} {p.inProfile && <span className="label">· already on your profile</span>}
                  </p>
                  {p.description && <p className="muted">{p.description}</p>}
                  <p className="label">{[p.technologies.join(", "), p.url].filter(Boolean).join(" · ")}</p>
                  <Evidence>{p.evidence}</Evidence>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(certs.length > 0 || achievements.length > 0) && (
        <section aria-labelledby="rv-more" className="review__section">
          <SectionRule id="rv-more" label="Certifications & achievements" />
          <ul className="review__rows">
            {certs.map((c, i) => (
              <li key={`c${i}`} className={`review-row ${c.use ? "is-on" : ""}`}>
                <UseToggle checked={c.use} disabled={c.inProfile} onChange={(use) => setCerts((all) => all.map((x2, j) => (j === i ? { ...x2, use } : x2)))} label={`Save certification ${c.value}`} />
                <div className="review-row__body">
                  <p className="review-row__title">
                    {c.value} <span className="label">· certification</span>
                  </p>
                  <Evidence>{c.evidence}</Evidence>
                </div>
              </li>
            ))}
            {achievements.map((a, i) => (
              <li key={`a${i}`} className={`review-row ${a.use ? "is-on" : ""}`}>
                <UseToggle checked={a.use} disabled={a.inProfile} onChange={(use) => setAchievements((all) => all.map((x2, j) => (j === i ? { ...x2, use } : x2)))} label={`Save achievement ${a.value}`} />
                <div className="review-row__body">
                  <p className="review-row__title">
                    {a.value} <span className="label">· achievement</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {text && (
        <details className="review__raw">
          <summary className="label label--paper">Show the full text CareerOS read</summary>
          <pre data-lenis-prevent>{text}</pre>
        </details>
      )}

      <div className="review__bar" role="region" aria-label="Save review">
        <p className="review__bar-count">
          <span className="num">{chosen}</span> {chosen === 1 ? "item" : "items"} selected
        </p>
        {needsName && <p className="review__bar-note flare">Keep your name selected — your profile needs one.</p>}
        <Button variant="signal" size="l" onClick={() => void save()} loading={apply.isPending} disabled={chosen === 0 || needsName} data-cursor-label="Save">
          Save to profile
        </Button>
      </div>
    </div>
  );
}
