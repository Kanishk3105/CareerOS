import { UserProfile } from "../../domain/profile/types";
import { ConflictError, ValidationError } from "../../common/errors";
import { ProfileInput } from "../../services/profile/validation";
import { UserProfileRepository } from "../../repositories/profile/types";
import { CreateProfileUseCase } from "../profile/createProfileUseCase";
import { UpdateProfileUseCase } from "../profile/updateProfileUseCase";
import { writeAudit } from "../auth/audit";
import { loadOwnedResume, ResumeDeps, ResumeView, toView } from "./resumeUseCases";

/** The values the user reviewed (and possibly corrected) on the resume review screen. */
export interface ReviewedResumeData {
  displayName?: string;
  currentRole?: string | null;
  professionalSummary?: string | null;
  yearsOfExperience?: number | null;
  contact?: { email?: string | null; phone?: string | null };
  links?: { linkedin?: string | null; github?: string | null; portfolio?: string | null };
  location?: { city?: string | null; country?: string | null };
  skills?: string[];
  experience?: NonNullable<ProfileInput["experience"]>;
  education?: NonNullable<ProfileInput["education"]>;
  projects?: NonNullable<ProfileInput["projects"]>;
  certifications?: NonNullable<ProfileInput["certifications"]>;
  achievements?: string[];
}

const ALLOWED = new Set([
  "displayName",
  "currentRole",
  "professionalSummary",
  "yearsOfExperience",
  "contact",
  "links",
  "location",
  "skills",
  "experience",
  "education",
  "projects",
  "certifications",
  "achievements",
]);

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Appends `incoming` items whose key isn't already present; returns the list and how many were added. */
function appendNew<T>(existing: T[], incoming: T[] | undefined, key: (item: T) => string): { list: T[]; added: number } {
  if (!incoming) return { list: existing, added: 0 };
  const seen = new Set(existing.map(key));
  const list = [...existing];
  for (const item of incoming) {
    const k = key(item);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    list.push(item);
  }
  return { list, added: list.length - existing.length };
}

export interface ApplyResumeResult {
  profile: UserProfile;
  resume: ResumeView;
  added: Record<string, number>;
  updatedFields: string[];
}

/**
 * Writes reviewed resume data into the User Profile — the single source of
 * truth everything else reads. Only what the user sent is written: single
 * values replace the profile's value, lists gain the entries they don't
 * already have (nothing is removed). Creates the profile when the user
 * has none yet.
 */
export class ApplyResumeToProfileUseCase {
  constructor(
    private readonly deps: ResumeDeps & { userProfileRepository: UserProfileRepository },
    private readonly createProfile: CreateProfileUseCase,
    private readonly updateProfile: UpdateProfileUseCase
  ) {}

  async execute(userId: string, resumeId: string, input: unknown): Promise<ApplyResumeResult> {
    const body = (input ?? {}) as { version?: unknown; profile?: unknown };
    if (typeof body.version !== "number") throw new ValidationError("version is required");
    if (!body.profile || typeof body.profile !== "object" || Array.isArray(body.profile)) throw new ValidationError("profile must be an object");
    const data = body.profile as ReviewedResumeData;
    const unknownKeys = Object.keys(data).filter((k) => !ALLOWED.has(k));
    if (unknownKeys.length) throw new ValidationError(`Unknown profile fields: ${unknownKeys.join(", ")}`);
    if (data.skills && (!Array.isArray(data.skills) || data.skills.some((s) => typeof s !== "string"))) {
      throw new ValidationError("skills must be a list of names");
    }

    const resume = await loadOwnedResume(this.deps, userId, resumeId);
    if (resume.version !== body.version) throw new ConflictError("This resume changed since you loaded it", { currentVersion: resume.version });

    const existing = await this.deps.userProfileRepository.findByUserId(userId);
    const base = {
      skills: existing?.skills ?? [],
      experience: existing?.experience ?? [],
      education: existing?.education ?? [],
      projects: existing?.projects ?? [],
      certifications: existing?.certifications ?? [],
      achievements: existing?.achievements ?? [],
    };

    const skills = appendNew(
      base.skills as NonNullable<ProfileInput["skills"]>,
      data.skills?.map((name) => ({ name: name.trim(), category: null, proficiency: null, verified: false })).filter((s) => s.name),
      (s) => norm(s.name)
    );
    const experience = appendNew(base.experience as NonNullable<ProfileInput["experience"]>, data.experience, (e) => `${norm(e.organization)}|${norm(e.role)}`);
    const education = appendNew(base.education as NonNullable<ProfileInput["education"]>, data.education, (e) => `${norm(e.institution)}|${norm(e.degree)}`);
    const projects = appendNew(base.projects as NonNullable<ProfileInput["projects"]>, data.projects, (p) => norm(p.name));
    const certifications = appendNew(base.certifications as NonNullable<ProfileInput["certifications"]>, data.certifications, (c) => norm(c.name));
    const achievements = appendNew(base.achievements, data.achievements?.map((a) => a.trim()), norm);

    const patch: ProfileInput = {};
    const updatedFields: string[] = [];
    for (const key of ["displayName", "currentRole", "professionalSummary", "yearsOfExperience"] as const) {
      if (data[key] !== undefined) {
        (patch as Record<string, unknown>)[key] = data[key];
        updatedFields.push(key);
      }
    }
    if (data.contact) {
      patch.contact = data.contact;
      updatedFields.push("contact");
    }
    if (data.links) {
      patch.links = data.links;
      updatedFields.push("links");
    }
    if (data.location) {
      patch.location = { ...(data.location.city !== undefined ? { city: data.location.city } : {}), ...(data.location.country !== undefined ? { country: data.location.country } : {}) };
      updatedFields.push("location");
    }
    const lists = { skills, experience, education, projects, certifications, achievements };
    const added: Record<string, number> = {};
    for (const [key, result] of Object.entries(lists)) {
      if (result.added > 0) {
        (patch as Record<string, unknown>)[key] = result.list;
        added[key] = result.added;
      }
    }

    const profile = existing ? await this.updateProfile.execute(userId, patch) : await this.createProfile.execute(userId, patch);

    const now = this.deps.clock().toISOString();
    const reviewed = { ...resume, reviewStatus: "APPLIED" as const, appliedToProfileAt: now, version: resume.version + 1, updatedAt: now };
    if (!(await this.deps.resumeRepository.update(reviewed, resume.version))) {
      throw new ConflictError("This resume changed since you loaded it", { currentVersion: resume.version });
    }
    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "RESUME_APPLIED_TO_PROFILE",
      userId,
      outcome: "success",
      metadata: { resumeId, updatedFields, added, createdProfile: !existing },
    });
    const usedBy = await this.deps.resumeRepository.usage(userId, resumeId);
    return { profile, resume: toView(reviewed, usedBy.length), added, updatedFields };
  }
}
