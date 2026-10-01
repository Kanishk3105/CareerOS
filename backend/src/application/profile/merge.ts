import { randomUUID } from "node:crypto";
import {
  CareerGoal,
  CertificationRecord,
  EducationRecord,
  EmploymentRecord,
  ProjectRecord,
  UserProfile,
  emptyContact,
  emptyLinks,
  emptyPreferences,
} from "../../domain/profile/types";
import { ProfileInput } from "../../services/profile/validation";

function withIds<T extends { id?: string }>(items: Array<Partial<T>> | undefined): T[] | undefined {
  if (!items) return undefined;
  return items.map((item) => ({ ...(item as T), id: item.id ?? randomUUID() }));
}

/** Drops keys the client didn't send so a partial object never clears siblings. */
function definedOnly<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/**
 * SRS-002-FR-011/012: only fields present in `input` are changed;
 * everything else on `base` is preserved untouched. List fields
 * (skills, education, ...) are replaced wholesale when the client
 * sends that key at all — a documented, section-level PATCH contract
 * rather than per-item add/remove endpoints.
 */
export function mergeProfileInput(base: UserProfile, input: ProfileInput): UserProfile {
  return {
    ...base,
    displayName: input.displayName !== undefined ? input.displayName : base.displayName,
    professionalSummary: input.professionalSummary !== undefined ? input.professionalSummary : base.professionalSummary,
    currentRole: input.currentRole !== undefined ? input.currentRole : base.currentRole,
    employmentStatus:
      input.employmentStatus !== undefined ? (input.employmentStatus as UserProfile["employmentStatus"]) : base.employmentStatus,
    industry: input.industry !== undefined ? input.industry : base.industry,
    seniority: input.seniority !== undefined ? input.seniority : base.seniority,
    yearsOfExperience: input.yearsOfExperience !== undefined ? input.yearsOfExperience : base.yearsOfExperience,
    location: input.location
      ? {
          country: input.location.country !== undefined ? input.location.country : base.location.country,
          state: input.location.state !== undefined ? input.location.state : base.location.state,
          city: input.location.city !== undefined ? input.location.city : base.location.city,
        }
      : base.location,
    timezone: input.timezone !== undefined ? input.timezone : base.timezone,
    skills:
      input.skills?.map((s) => ({
        name: s.name ?? "",
        category: s.category ?? null,
        proficiency: s.proficiency ?? null,
        verified: s.verified ?? false,
      })) ?? base.skills,
    education: (withIds<EducationRecord>(input.education) as EducationRecord[] | undefined) ?? base.education,
    experience: (withIds<EmploymentRecord>(input.experience) as EmploymentRecord[] | undefined) ?? base.experience,
    certifications:
      (withIds<CertificationRecord>(input.certifications) as CertificationRecord[] | undefined) ?? base.certifications,
    careerGoals: (withIds<CareerGoal>(input.careerGoals) as CareerGoal[] | undefined) ?? base.careerGoals,
    contact: input.contact ? { ...emptyContact(), ...base.contact, ...definedOnly(input.contact) } : base.contact,
    links: input.links ? { ...emptyLinks(), ...base.links, ...definedOnly(input.links) } : base.links,
    projects:
      input.projects?.map((p) => ({
        id: p.id ?? randomUUID(),
        name: p.name ?? "",
        role: p.role ?? null,
        description: p.description ?? null,
        url: p.url ?? null,
        technologies: p.technologies ?? [],
        startDate: p.startDate ?? null,
        endDate: p.endDate ?? null,
      })) ?? base.projects,
    achievements: input.achievements?.map((a) => a.trim()) ?? base.achievements,
    interests: input.interests?.map((i) => i.trim()) ?? base.interests,
    preferences: input.preferences
      ? {
          ...emptyPreferences(),
          ...base.preferences,
          ...(input.preferences.targetRoles !== undefined ? { targetRoles: input.preferences.targetRoles } : {}),
          ...(input.preferences.targetIndustries !== undefined
            ? { targetIndustries: input.preferences.targetIndustries }
            : {}),
          ...(input.preferences.preferredLocations !== undefined
            ? { preferredLocations: input.preferences.preferredLocations }
            : {}),
          ...(input.preferences.workArrangement !== undefined
            ? { workArrangement: input.preferences.workArrangement as UserProfile["preferences"]["workArrangement"] }
            : {}),
          ...(input.preferences.employmentTypes !== undefined
            ? { employmentTypes: input.preferences.employmentTypes as UserProfile["preferences"]["employmentTypes"] }
            : {}),
          ...(input.preferences.salaryPreference !== undefined
            ? { salaryPreference: input.preferences.salaryPreference }
            : {}),
          ...(input.preferences.relocationPreference !== undefined
            ? { relocationPreference: input.preferences.relocationPreference }
            : {}),
        }
      : base.preferences,
  };
}
