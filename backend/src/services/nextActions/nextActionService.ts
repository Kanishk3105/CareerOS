import { JobApplication } from "../../domain/applications/types";
import { UpcomingDeadline } from "../../repositories/applications/types";
import { Resume } from "../../domain/resumes/types";
import { Readiness } from "../readiness/readinessService";
import { Recommendations } from "../recommendations/recommendationService";

/**
 * Next best actions: rules over the user's real state, ranked by urgency.
 * Each action says what to do, why now (the fact that triggered it), and
 * where to do it. No action is produced without a triggering fact.
 */
export type NextActionKind =
  | "DEADLINE_OVERDUE"
  | "DEADLINE_SOON"
  | "OFFER_DECISION"
  | "INTERVIEW_PREP"
  | "INTERVIEW_SOON"
  | "UPLOAD_RESUME"
  | "REVIEW_RESUME"
  | "FOLLOW_UP"
  | "FINISH_APPLICATION"
  | "APPLY_TOP_MATCH"
  | "COMPLETE_PROFILE"
  | "BUILD_SKILL";

export interface NextAction {
  id: string;
  kind: NextActionKind;
  title: string;
  reason: string;
  cta: string;
  href: string;
  priority: number;
}

const DAY = 86_400_000;
const FOLLOW_UP_AFTER_DAYS = 10;

const who = (a: { companyName: string | null; jobTitle: string | null }) =>
  [a.jobTitle, a.companyName].filter(Boolean).join(" at ") || "this application";

export function nextActions(input: {
  now: Date;
  applications: JobApplication[];
  openDeadlines: UpcomingDeadline[];
  resumes: Resume[];
  profileReadiness: Readiness;
  applicationReadiness: Readiness;
  recommendations: Recommendations | null;
  /** Interview preparations (SRS-006), to link interview-stage applications to practice. */
  preps?: Array<{ id: string; applicationId: string | null; company: string; role: string; interviewAt: string | null; status: string }>;
}): NextAction[] {
  const { now, applications, openDeadlines, resumes } = input;
  const actions: NextAction[] = [];
  const live = applications.filter((a) => a.status !== "ARCHIVED");
  const withDeadline = new Set(openDeadlines.map((d) => d.deadline.applicationId));
  const activePreps = (input.preps ?? []).filter((p) => p.status === "ACTIVE");
  const soon = (p: { interviewAt: string | null }) => !!p.interviewAt && Date.parse(p.interviewAt) >= now.getTime() && Date.parse(p.interviewAt) - now.getTime() <= 3 * DAY;
  for (const p of activePreps.filter(soon)) {
    const days = Math.floor((Date.parse(p.interviewAt!) - now.getTime()) / DAY);
    actions.push({
      id: `interview-soon:${p.id}`,
      kind: "INTERVIEW_SOON",
      title: `Interview ${days < 1 ? "today" : `in ${days} day${days === 1 ? "" : "s"}`}: ${p.role} at ${p.company}`,
      reason: "Run a mock interview or practise the topics you haven't covered.",
      cta: "Practise",
      href: `/app/interviews/${p.id}`,
      priority: 94,
    });
  }

  for (const { deadline, companyName, jobTitle } of openDeadlines) {
    const due = Date.parse(deadline.dueAt);
    // Whole days late (overdue) or whole days left, rounded down either way.
    const late = Math.floor((now.getTime() - due) / DAY);
    const left = Math.floor((due - now.getTime()) / DAY);
    const what = deadline.type.toLowerCase().replace(/_/g, " ");
    if (due < now.getTime()) {
      actions.push({
        id: `deadline-overdue:${deadline.id}`,
        kind: "DEADLINE_OVERDUE",
        title: `Overdue ${what}: ${who({ companyName, jobTitle })}`,
        reason: late < 1 ? "It was due earlier today." : `It was due ${late} day${late === 1 ? "" : "s"} ago.`,
        cta: "Open application",
        href: `/app/applications/${deadline.applicationId}`,
        priority: 100,
      });
    } else if (due - now.getTime() <= 3 * DAY) {
      actions.push({
        id: `deadline-soon:${deadline.id}`,
        kind: "DEADLINE_SOON",
        title: `${what[0]!.toUpperCase()}${what.slice(1)} for ${who({ companyName, jobTitle })}`,
        reason: left < 1 ? "It's due today." : `It's due in ${left} day${left === 1 ? "" : "s"}.`,
        cta: "Open application",
        href: `/app/applications/${deadline.applicationId}`,
        priority: 92,
      });
    }
  }

  for (const app of live) {
    if (app.status === "OFFER") {
      actions.push({ id: `offer:${app.id}`, kind: "OFFER_DECISION", title: `Decide on the offer: ${who(app)}`, reason: "You recorded an offer and haven't accepted or declined it.", cta: "Review offer", href: `/app/applications/${app.id}`, priority: 96 });
    } else if (app.status === "INTERVIEWING") {
      const prep = activePreps.find((p) => p.applicationId === app.id);
      if (!prep || !soon(prep)) {
        actions.push(
          prep
            ? { id: `interview:${app.id}`, kind: "INTERVIEW_PREP", title: `Practise for your interview: ${who(app)}`, reason: "Your preparation plan is ready.", cta: "Practise", href: `/app/interviews/${prep.id}`, priority: 88 }
            : { id: `interview:${app.id}`, kind: "INTERVIEW_PREP", title: `Prepare for your interview: ${who(app)}`, reason: "This application is in the interview stage — CareerOS can build a practice plan from the role and your profile.", cta: "Start preparing", href: `/app/interviews/new?applicationId=${app.id}`, priority: 88 }
        );
      }
    } else if (app.status === "APPLIED" && !withDeadline.has(app.id)) {
      const since = Date.parse(app.lastActivityAt);
      const days = Math.floor((now.getTime() - since) / DAY);
      if (days >= FOLLOW_UP_AFTER_DAYS) {
        actions.push({
          id: `follow-up:${app.id}`,
          kind: "FOLLOW_UP",
          title: `Follow up: ${who(app)}`,
          reason: `No activity recorded for ${days} days since you applied.`,
          cta: "Plan a follow-up",
          href: `/app/applications/${app.id}`,
          priority: 70,
        });
      }
    } else if ((app.status === "PLANNED" || app.status === "DRAFT") && app.jobPostingId) {
      actions.push({
        id: `finish:${app.id}`,
        kind: "FINISH_APPLICATION",
        title: `Finish applying: ${who(app)}`,
        reason: app.status === "DRAFT" ? "You started this application." : "You saved this role.",
        cta: "Continue with Easy Apply",
        href: `/app/jobs/${app.jobPostingId}/apply`,
        priority: 66,
      });
    }
  }

  if (resumes.length === 0) {
    actions.push({ id: "upload-resume", kind: "UPLOAD_RESUME", title: "Upload your resume", reason: "CareerOS reads it to fill your profile, and Easy Apply attaches it.", cta: "Upload resume", href: "/app/profile#resume", priority: 86 });
  } else {
    const pending = resumes.find((r) => r.reviewStatus === "PENDING" && r.extractionStatus === "EXTRACTED");
    if (pending) {
      actions.push({ id: `review-resume:${pending.id}`, kind: "REVIEW_RESUME", title: "Review what CareerOS read from your resume", reason: `“${pending.label}” hasn't been reviewed — nothing from it is in your profile yet.`, cta: "Review", href: `/app/profile/resume/${pending.id}`, priority: 84 });
    }
  }

  const recs = input.recommendations;
  if (recs) {
    const fresh = recs.sections.find((s) => s.key === "HIGH_ALIGNMENT")?.items ?? [];
    const best = fresh[0];
    if (best) {
      actions.push({
        id: `apply-top:${best.job.id}`,
        kind: "APPLY_TOP_MATCH",
        title: `Apply to ${best.job.title} at ${best.job.company}`,
        reason: `${best.score} match — ${best.reasons[0] ?? "strong alignment with your profile"}.${fresh.length > 1 ? ` ${fresh.length - 1} more high-alignment role${fresh.length === 2 ? "" : "s"} waiting.` : ""}`,
        cta: "Easy Apply",
        href: `/app/jobs/${best.job.id}/apply`,
        priority: 62,
      });
    }
    const gap = recs.skillGaps[0];
    if (gap && gap.roles >= 2) {
      actions.push({ id: `skill:${gap.skill.toLowerCase()}`, kind: "BUILD_SKILL", title: `Build ${gap.skill}`, reason: `It's the required skill you're missing most often — in ${gap.roles} roles you otherwise align with.`, cta: "See those roles", href: `/app/jobs?gap=${encodeURIComponent(gap.skill)}`, priority: 30 });
    }
  }

  // The single most useful missing piece of the profile, then of application data.
  const profileGap = input.profileReadiness.checks.find((c) => !c.met && c.key !== "resume_reviewed");
  if (profileGap) {
    actions.push({ id: `profile:${profileGap.key}`, kind: "COMPLETE_PROFILE", title: `Add: ${profileGap.label.toLowerCase()}`, reason: profileGap.why, cta: "Add it", href: profileGap.fixPath, priority: 50 });
  }
  const applyGap = input.applicationReadiness.checks.find((c) => !c.met && c.key !== "primary_resume");
  if (applyGap) {
    actions.push({ id: `apply-data:${applyGap.key}`, kind: "COMPLETE_PROFILE", title: `Add: ${applyGap.label.toLowerCase()}`, reason: applyGap.why, cta: "Add it", href: applyGap.fixPath, priority: 48 });
  }

  return actions.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
}
