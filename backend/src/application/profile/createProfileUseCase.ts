import { UserProfile, emptyPreferences, emptyContact, emptyLinks } from "../../domain/profile/types";
import { ConflictError, ValidationError } from "../../common/errors";
import { validateProfileInput, ProfileInput } from "../../services/profile/validation";
import { calculateCompleteness, COMPLETE_THRESHOLD_PERCENTAGE } from "../../services/profile/completenessService";
import { ProfileDeps } from "./deps";
import { mergeProfileInput } from "./merge";

/**
 * SRS-002-FR-001..005: creates the single profile for the authenticated
 * user (never for another user — the caller always supplies its own
 * userId, established by auth middleware, never a client-chosen one).
 */
export class CreateProfileUseCase {
  constructor(private readonly deps: ProfileDeps) {}

  async execute(userId: string, input: ProfileInput): Promise<UserProfile> {
    const existing = await this.deps.userProfileRepository.findByUserId(userId);
    if (existing) {
      throw new ConflictError("A profile already exists for this user");
    }

    const problems = validateProfileInput(input, { requireDisplayName: true });
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const now = this.deps.clock();
    const skeleton: UserProfile = {
      id: this.deps.idGenerator(),
      userId,
      displayName: "",
      professionalSummary: null,
      currentRole: null,
      employmentStatus: null,
      industry: null,
      seniority: null,
      yearsOfExperience: null,
      location: { country: null, state: null, city: null },
      timezone: null,
      skills: [],
      education: [],
      experience: [],
      certifications: [],
      careerGoals: [],
      preferences: emptyPreferences(),
      contact: emptyContact(),
      links: emptyLinks(),
      projects: [],
      achievements: [],
      interests: [],
      status: "INCOMPLETE",
      version: 1,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const merged = mergeProfileInput(skeleton, input);
    const completeness = calculateCompleteness(merged);
    merged.status = completeness.percentage >= COMPLETE_THRESHOLD_PERCENTAGE ? "COMPLETE" : "INCOMPLETE";

    await this.deps.userProfileRepository.insert(merged);
    return merged;
  }
}
