import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button, ButtonLink, ErrorState, Field, LoadingBlock, Notice } from "../../components/ui/primitives";
import { SplitHeadline } from "../../components/experience/motion";
import { useToast } from "../../components/feedback/Toasts";
import { userMessage } from "../../services/api/errors";
import type { UserProfile } from "../../types/api";
import { useProfile, useSaveProfile } from "../profile/api";
import { useResumes } from "../resumes/api";
import { ResumeDropzone } from "../resumes/ResumePanel";
import { useReadiness } from "../insights/api";
import { ReadinessMeter } from "../insights/components";
import { useAuth } from "../auth/AuthProvider";
import "./onboarding.css";

const list = (raw: string) =>
  raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** The few things recommendations and Easy Apply can't work well without — asked only if the profile lacks them. */
function missingEssentials(p: UserProfile | null) {
  return {
    name: !p?.displayName.trim(),
    targetRoles: !p || p.preferences.targetRoles.length === 0,
    workMode: !p || (p.preferences.workArrangement === null && p.preferences.preferredLocations.length === 0),
    years: p?.yearsOfExperience == null,
    skills: !p || p.skills.length < 5,
    phone: !p?.contact.phone,
    location: !p || (!p.location.city && !p.location.country),
  };
}

function Progress({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol className="onboard__progress" aria-label="Setup progress">
      {["Your resume", "A few essentials", "Ready"].map((label, i) => (
        <li key={label} className={i + 1 < step ? "is-done" : i + 1 === step ? "is-current" : ""} aria-current={i + 1 === step ? "step" : undefined}>
          <span className="num">{i + 1}</span> {label}
        </li>
      ))}
    </ol>
  );
}

export function OnboardingPage() {
  const profile = useProfile();
  const resumes = useResumes();
  const readiness = useReadiness();
  const navigate = useNavigate();
  const [skippedResume, setSkippedResume] = useState(false);
  const flagKey = `careeros:onboarded:${useAuth().session?.userId ?? "anon"}`;
  // Once the essentials were answered (or deliberately left blank), setup is over: it never asks again.
  const [finished, setFinished] = useState(() => {
    try {
      return localStorage.getItem(flagKey) === "1";
    } catch {
      return false;
    }
  });
  const finish = () => {
    setFinished(true);
    try {
      localStorage.setItem(flagKey, "1");
    } catch {
      // Private mode: the profile itself still records the answers.
    }
  };

  if (profile.isPending || resumes.isPending) return <LoadingBlock label="Getting set up" />;
  if (profile.isError) return <ErrorState message={userMessage(profile.error)} onRetry={() => profile.refetch()} />;
  if (resumes.isError) return <ErrorState message={userMessage(resumes.error)} onRetry={() => resumes.refetch()} />;

  const p = profile.data?.data ?? null;
  const pendingReview = resumes.data.find((r) => r.reviewStatus === "PENDING" && r.extractionStatus === "EXTRACTED");
  const reviewed = resumes.data.some((r) => r.reviewStatus === "APPLIED");
  const missing = missingEssentials(p);
  const anyMissing = Object.values(missing).some(Boolean);

  // Step 1: resume first, unless the user already has one or chose to skip.
  if (resumes.data.length === 0 && !skippedResume && !p) {
    return (
      <div className="onboard">
        <Progress step={1} />
        <header className="onboard__head">
          <p className="label">Welcome to CareerOS</p>
          <SplitHeadline text="Start with your resume." accent={["resume."]} className="display display-l" />
          <p className="lede">CareerOS reads it and shows you everything it found. You check it, fix anything that's off, and your profile fills itself — nothing is saved until you say so.</p>
        </header>
        <ResumeDropzone onUploaded={(r) => (r.extractionStatus === "EXTRACTED" ? navigate(`/app/profile/resume/${r.id}?from=welcome`, { viewTransition: true }) : undefined)} />
        <p className="muted">
          No resume handy?{" "}
          <button type="button" className="link-button" onClick={() => setSkippedResume(true)}>
            Answer a few questions instead
          </button>
        </p>
      </div>
    );
  }

  if (pendingReview && !reviewed) {
    return (
      <div className="onboard">
        <Progress step={1} />
        <header className="onboard__head">
          <p className="label">Almost there</p>
          <SplitHeadline text="Check what CareerOS read." className="display display-l" />
          <p className="lede">“{pendingReview.label}” is uploaded. Review it so it can fill your profile.</p>
        </header>
        <div className="row wrap">
          <ButtonLink to={`/app/profile/resume/${pendingReview.id}?from=welcome`} variant="signal" size="l" cursorLabel="Review">
            Review my resume
          </ButtonLink>
          <button type="button" className="link-button" onClick={() => setSkippedResume(true)}>
            Skip for now
          </button>
        </div>
      </div>
    );
  }

  if (anyMissing && !finished) return <Essentials profile={p} missing={missing} onDone={finish} />;

  return (
    <div className="onboard">
      <Progress step={3} />
      <header className="onboard__head">
        <p className="label signal">You're set up</p>
        <SplitHeadline text="CareerOS knows enough to help." accent={["help."]} className="display display-l" />
        <p className="lede">Your recommendations are ready. Anything you add to your profile later sharpens them straight away.</p>
      </header>
      {readiness.data && (
        <div className="onboard__meters">
          <ReadinessMeter readiness={readiness.data.profile} label="Career understanding" compact />
          <ReadinessMeter readiness={readiness.data.application} label="Ready to apply" compact />
        </div>
      )}
      <div className="row wrap">
        <ButtonLink to="/app/recommendations" variant="signal" size="l" cursorLabel="See">
          See roles that fit
        </ButtonLink>
        <ButtonLink to="/app" variant="ghost" size="l">
          Go to Control
        </ButtonLink>
      </div>
    </div>
  );
}

function Essentials({ profile, missing, onDone }: { profile: UserProfile | null; missing: ReturnType<typeof missingEssentials>; onDone: () => void }) {
  const save = useSaveProfile(profile !== null);
  const { notify } = useToast();
  const [f, setF] = useState({ name: "", targetRoles: "", workMode: "", locations: "", years: "", skills: profile?.skills.map((s) => s.name).join(", ") ?? "", phone: "", city: "", country: "" });
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const count = Object.values(missing).filter(Boolean).length;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const body: Record<string, unknown> = {};
    if (missing.name) body.displayName = f.name.trim();
    if (missing.targetRoles && f.targetRoles.trim()) body.preferences = { ...(body.preferences as object), targetRoles: list(f.targetRoles) };
    if (missing.workMode && (f.workMode || f.locations.trim())) {
      body.preferences = { ...(body.preferences as object), ...(f.workMode ? { workArrangement: f.workMode } : {}), ...(f.locations.trim() ? { preferredLocations: list(f.locations) } : {}) };
    }
    if (missing.years && f.years.trim()) {
      if (!/^\d{1,2}(\.\d)?$/.test(f.years.trim())) {
        setError("Years of experience must be a number.");
        return;
      }
      body.yearsOfExperience = Number(f.years);
    }
    if (missing.skills && f.skills.trim()) {
      const known = new Map(profile?.skills.map((s) => [s.name.toLowerCase(), s]) ?? []);
      body.skills = list(f.skills).map((name) => known.get(name.toLowerCase()) ?? { name });
    }
    if (missing.phone && f.phone.trim()) body.contact = { phone: f.phone.trim() };
    if (missing.location && (f.city.trim() || f.country.trim())) body.location = { city: f.city.trim() || null, country: f.country.trim() || null };
    if (Object.keys(body).length === 0) {
      if (profile) onDone();
      else setError("Add your name to continue.");
      return;
    }
    try {
      await save.mutateAsync(body);
      notify("Saved to your profile.");
      onDone();
    } catch (err) {
      setError(userMessage(err));
    }
  }

  return (
    <div className="onboard">
      <Progress step={2} />
      <header className="onboard__head">
        <p className="label">{count === 1 ? "One question" : `${count} quick questions`}</p>
        <SplitHeadline text="Just what CareerOS doesn't know yet." className="display display-l" />
        <p className="lede">Everything else already came from {profile ? "your profile" : "you"}. Answers are saved to your profile — you won't be asked again.</p>
      </header>
      <form className="onboard__form" onSubmit={onSubmit} noValidate>
        {missing.name && (
          <Field label="Your name" required>
            <input className="input" autoComplete="name" value={f.name} onChange={set("name")} />
          </Field>
        )}
        {missing.targetRoles && (
          <Field label="Which roles are you aiming for?" hint="Comma separated, e.g. Platform Engineer, Backend Engineer">
            <input className="input" value={f.targetRoles} onChange={set("targetRoles")} />
          </Field>
        )}
        {missing.workMode && (
          <div className="app-form__grid">
            <Field label="How do you want to work?">
              <select className="input" value={f.workMode} onChange={set("workMode")}>
                <option value="">No preference</option>
                <option value="REMOTE">Remote only</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONSITE">On-site</option>
              </select>
            </Field>
            <Field label="Preferred cities" hint="Optional, comma separated">
              <input className="input" value={f.locations} onChange={set("locations")} />
            </Field>
          </div>
        )}
        {missing.years && (
          <Field label="Years of professional experience">
            <input className="input" inputMode="decimal" value={f.years} onChange={set("years")} />
          </Field>
        )}
        {missing.skills && (
          <Field label="Your main skills" hint="At least five, comma separated — they carry most of every match.">
            <textarea className="input input--short" value={f.skills} onChange={set("skills")} />
          </Field>
        )}
        {(missing.phone || missing.location) && (
          <div className="app-form__grid">
            {missing.phone && (
              <Field label="Phone" hint="Most application forms require one.">
                <input className="input" type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} />
              </Field>
            )}
            {missing.location && (
              <>
                <Field label="City">
                  <input className="input" autoComplete="address-level2" value={f.city} onChange={set("city")} />
                </Field>
                <Field label="Country">
                  <input className="input" autoComplete="country-name" value={f.country} onChange={set("country")} />
                </Field>
              </>
            )}
          </div>
        )}
        {error && <Notice tone="error">{error}</Notice>}
        <div className="row wrap">
          <Button type="submit" variant="signal" size="l" loading={save.isPending} disabled={missing.name && !f.name.trim()}>
            Save and continue
          </Button>
          {profile && (
            <Link to="/app/recommendations" className="label label--paper">
              Skip — show my recommendations →
            </Link>
          )}
        </div>
      </form>
    </div>
  );
}
