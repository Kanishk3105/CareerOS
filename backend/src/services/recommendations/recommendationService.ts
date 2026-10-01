import { CareerMemory, CareerProfile, JobPosting, MatchedRequirement, MissingRequirement, Recommendation } from "../../domain/matching/types";
import { JobApplication } from "../../domain/applications/types";
import { computeMatch } from "../matching/matchingService";

/**
 * Recommendation-first job discovery. Every score is the deterministic
 * match score (services/matching) computed live against the user's
 * profile; every "why" line is derived from the same comparison. Nothing
 * here is estimated, sampled or generated.
 */

export type SectionKey = "HIGH_ALIGNMENT" | "GOOD_FIT" | "STRETCH" | "SKILL_BUILDING" | "SAVED" | "APPLIED";

export interface RecommendedJob {
  job: {
    id: string;
    title: string;
    company: string;
    location: string;
    employmentType: string;
    workArrangement: string | null;
    minExperienceYears: number | null;
    updatedAt: string;
  };
  score: number;
  recommendation: Recommendation;
  matchedRequirements: MatchedRequirement[];
  missingRequirements: MissingRequirement[];
  /** Why this role fits, most important first. */
  reasons: string[];
  /** What stands between the user and this role. */
  gaps: string[];
  section: SectionKey;
  roleAligned: boolean;
  /** Entry-level posting for someone with several years of experience. */
  belowLevel: boolean;
  application: { id: string; status: string } | null;
}

export interface CareerDirection {
  role: string;
  /** Aligned roles (score ≥ 60) in this family, and how many aligned roles there are overall. */
  alignedRoles: number;
  totalAligned: number;
  averageScore: number;
  strongestSkills: string[];
  evidence: string[];
}

export interface SkillGap {
  skill: string;
  /** Roles (score ≥ 40) that list it as required and the user lacks. */
  roles: number;
  companies: string[];
}

export interface Recommendations {
  top: RecommendedJob[];
  sections: Array<{ key: SectionKey; items: RecommendedJob[] }>;
  direction: CareerDirection | null;
  skillGaps: SkillGap[];
  basis: { jobsConsidered: number; belowThreshold: number; targetRoles: string[]; skills: number; hasMemory: boolean };
}

const SUBMITTED = new Set(["APPLIED", "SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN"]);
const SAVED = new Set(["PLANNED", "DRAFT"]);

const ENTRY_LEVEL = /\b(junior|jr\.?|intern(ship)?|graduate|entry[- ]level|trainee)\b/i;

const SENIORITY = /\b(senior|sr\.?|staff|principal|lead|junior|jr\.?|head of|chief|intern)\b/gi;

/** "Staff Backend Engineer, Payments (Contract)" → "Backend Engineer". */
export function roleFamily(title: string): string {
  const family = title
    .replace(/\(.*?\)/g, "")
    .replace(/,.*$/, "")
    .replace(SENIORITY, "")
    .replace(/\s+/g, " ")
    .trim();
  return family || title;
}

const capitalize = (s: string) => s.replace(/(^|[\s/-])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
const list = (items: string[]) => (items.length <= 2 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

export function buildRecommendations(input: {
  profile: CareerProfile;
  memory: CareerMemory | null;
  jobs: JobPosting[];
  applications: JobApplication[];
  interests: string[];
}): Recommendations {
  const { profile, memory, jobs, applications } = input;
  const targetRoles = [...new Set([...(profile.targetRoles ?? []), ...(memory?.targetRoles ?? [])].map((r) => r.trim()).filter(Boolean))];
  const liveApps = applications.filter((a) => a.status !== "ARCHIVED" && a.jobPostingId);
  const appByJob = new Map(liveApps.map((a) => [a.jobPostingId!, a]));
  const preferred = profile.preferredLocations.map((l) => l.toLowerCase());

  const scored: RecommendedJob[] = jobs
    .filter((j) => j.status === "ACTIVE")
    .map((job) => {
      const m = computeMatch(profile, memory, job);
      const requiredMet = m.matchedRequirements.filter((r) => r.kind === "REQUIRED").map((r) => r.skill);
      const requiredMissing = m.missingRequirements.filter((r) => r.kind === "REQUIRED").map((r) => r.skill);
      const preferredMet = m.matchedRequirements.filter((r) => r.kind === "PREFERRED").map((r) => r.skill);
      const title = job.title.toLowerCase();
      const aligned = targetRoles.find((r) => title.includes(r.toLowerCase())) ?? null;
      const spell = (s: string) => [...job.requiredSkills, ...job.preferredSkills].find((k) => k.toLowerCase() === s) ?? capitalize(s);

      const reasons: string[] = [];
      const requiredCount = job.requiredSkills.length;
      if (requiredCount > 0 && requiredMissing.length === 0) reasons.push(`You have every required skill: ${list(requiredMet.map(spell))}`);
      else if (requiredMet.length > 0) reasons.push(`You have ${requiredMet.length} of ${requiredCount} required skills: ${list(requiredMet.map(spell))}`);
      if (aligned) reasons.push(`Matches your target role “${aligned}”`);
      if (preferredMet.length > 0) reasons.push(`Bonus skills you have: ${list(preferredMet.map(spell))}`);
      if (job.minExperienceYears && profile.experienceYears >= job.minExperienceYears) {
        reasons.push(`Your ${profile.experienceYears} years meet the ${job.minExperienceYears}-year minimum`);
      }
      if (job.location.toLowerCase() === "remote") {
        if (profile.remoteOnly) reasons.push("Remote, as you prefer");
      } else if (preferred.includes(job.location.toLowerCase())) reasons.push(`In ${job.location}, one of your preferred locations`);

      const gaps: string[] = [];
      if (requiredMissing.length) gaps.push(`Missing required: ${list(requiredMissing.map(spell))}`);
      if (job.minExperienceYears && profile.experienceYears < job.minExperienceYears) {
        gaps.push(`Asks for ${job.minExperienceYears} years; your profile says ${profile.experienceYears}`);
      }
      if (profile.remoteOnly && job.location.toLowerCase() !== "remote") gaps.push(`On-site in ${job.location}; you prefer remote`);
      // The match score compares skills and minimum years, not level: an entry-level role for an
      // experienced person is flagged rather than presented as a top fit.
      const belowLevel = ENTRY_LEVEL.test(job.title) && profile.experienceYears >= 4;
      if (belowLevel) gaps.push(`Entry-level role — your profile says ${profile.experienceYears} years`);

      const app = appByJob.get(job.id) ?? null;
      let section: SectionKey;
      if (app && SUBMITTED.has(app.status)) section = "APPLIED";
      else if (app && SAVED.has(app.status)) section = "SAVED";
      else if (m.score >= 75 && requiredMissing.length === 0 && !belowLevel) section = "HIGH_ALIGNMENT";
      else if (m.score >= 60 && requiredMissing.length <= 1) section = "GOOD_FIT";
      // A stretch is within reach: the user already meets at least half of what the role requires.
      else if (m.score >= 45 && requiredMet.length * 2 >= requiredCount && requiredMissing.length <= 2) section = "STRETCH";
      else section = "SKILL_BUILDING";

      return {
        job: {
          id: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          employmentType: job.employmentType,
          workArrangement: job.workArrangement ?? null,
          minExperienceYears: job.minExperienceYears,
          updatedAt: job.updatedAt,
        },
        score: m.score,
        recommendation: m.recommendation,
        matchedRequirements: m.matchedRequirements,
        missingRequirements: m.missingRequirements,
        reasons,
        gaps,
        section,
        roleAligned: aligned !== null,
        belowLevel,
        application: app ? { id: app.id, status: app.status } : null,
      };
    })
    // Highest score first; ties go to target-role alignment, then the newest posting, then id for stability.
    .sort((a, b) => b.score - a.score || Number(b.roleAligned) - Number(a.roleAligned) || b.job.updatedAt.localeCompare(a.job.updatedAt) || a.job.id.localeCompare(b.job.id));

  // Skill gaps across reachable roles: which missing required skills unlock the most.
  // A gap only "unlocks" a role the user is otherwise in the running for (meets some of its requirements).
  const meetsSome = (r: RecommendedJob) => r.matchedRequirements.some((m) => m.kind === "REQUIRED");
  const reachable = scored.filter((r) => r.score >= 40 && r.section !== "APPLIED" && meetsSome(r));
  const gapCounts = new Map<string, { roles: number; companies: Set<string>; label: string }>();
  for (const r of reachable) {
    for (const miss of r.missingRequirements.filter((x) => x.kind === "REQUIRED")) {
      const label = [...jobs.find((j) => j.id === r.job.id)!.requiredSkills].find((k) => k.toLowerCase() === miss.skill) ?? capitalize(miss.skill);
      const entry = gapCounts.get(miss.skill) ?? { roles: 0, companies: new Set<string>(), label };
      entry.roles += 1;
      entry.companies.add(r.job.company);
      gapCounts.set(miss.skill, entry);
    }
  }
  const skillGaps: SkillGap[] = [...gapCounts.values()]
    .sort((a, b) => b.roles - a.roles || a.label.localeCompare(b.label))
    .slice(0, 6)
    .map((g) => ({ skill: g.label, roles: g.roles, companies: [...g.companies].slice(0, 3) }));

  // Skill-building is only worth showing when the gap is one of the common ones (or a stated interest).
  const topGapSkills = new Set(skillGaps.slice(0, 3).map((g) => g.skill.toLowerCase()));
  const interests = input.interests.map((i) => i.toLowerCase());
  const skillBuilding = scored.filter(
    (r) =>
      r.section === "SKILL_BUILDING" &&
      meetsSome(r) &&
      r.missingRequirements.filter((m) => m.kind === "REQUIRED").length <= 3 &&
      r.missingRequirements.some((m) => topGapSkills.has(m.skill) || interests.some((i) => i.includes(m.skill)))
  );

  // Career direction: the role family where the user's aligned roles concentrate.
  const alignedSet = scored.filter((r) => r.score >= 60 && !r.belowLevel);
  let direction: CareerDirection | null = null;
  if (alignedSet.length > 0) {
    const families = new Map<string, RecommendedJob[]>();
    for (const r of alignedSet) families.set(roleFamily(r.job.title), [...(families.get(roleFamily(r.job.title)) ?? []), r]);
    // A family's strength: the average of its best three roles, plus a little for depth — so one
    // excellent family isn't outvoted by a family that simply has more postings.
    const strength = (rs: RecommendedJob[]) => {
      const best = rs.map((r) => r.score).sort((x, y) => y - x).slice(0, 3);
      return best.reduce((n, v) => n + v, 0) / best.length + 2 * best.length;
    };
    const [role, members] = [...families.entries()].sort((a, b) => strength(b[1]) - strength(a[1]) || a[0].localeCompare(b[0]))[0]!;
    const skillFreq = new Map<string, number>();
    for (const r of members) for (const m of r.matchedRequirements) skillFreq.set(m.skill, (skillFreq.get(m.skill) ?? 0) + 1);
    const strongestSkills = [...skillFreq.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4)
      .map(([s]) => [...jobs.flatMap((j) => [...j.requiredSkills, ...j.preferredSkills])].find((k) => k.toLowerCase() === s) ?? capitalize(s));
    const averageScore = Math.round(members.reduce((n, r) => n + r.score, 0) / members.length);
    const evidence = [
      `${members.length} of your ${alignedSet.length} aligned roles are ${role} roles, averaging a ${averageScore} match`,
      `Built on ${list(strongestSkills)} from your profile`,
    ];
    const target = targetRoles.find((t) => role.toLowerCase().includes(t.toLowerCase()) || t.toLowerCase().includes(role.toLowerCase()));
    evidence.push(target ? `Consistent with your target role “${target}”` : targetRoles.length ? `Different from your stated targets (${list(targetRoles)}) — worth a look` : "You haven't set target roles yet");
    direction = { role, alignedRoles: members.length, totalAligned: alignedSet.length, averageScore, strongestSkills, evidence };
  }

  const bySection = (key: SectionKey) => (key === "SKILL_BUILDING" ? skillBuilding : scored.filter((r) => r.section === key));
  const sections = (["HIGH_ALIGNMENT", "GOOD_FIT", "STRETCH", "SKILL_BUILDING", "SAVED", "APPLIED"] as SectionKey[]).map((key) => ({ key, items: bySection(key) }));
  const top = scored.filter((r) => (r.section === "HIGH_ALIGNMENT" || r.section === "GOOD_FIT") && !r.belowLevel).slice(0, 3);
  const shown = new Set(sections.flatMap((s) => s.items.map((i) => i.job.id)));

  return {
    top,
    sections,
    direction,
    skillGaps,
    basis: { jobsConsidered: scored.length, belowThreshold: scored.filter((r) => !shown.has(r.job.id)).length, targetRoles, skills: profile.skills.length, hasMemory: memory !== null },
  };
}
