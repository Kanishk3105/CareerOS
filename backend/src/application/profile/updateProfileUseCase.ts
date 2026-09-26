import { UserProfile } from "../../domain/profile/types";
import { NotFoundError, ValidationError } from "../../common/errors";
import { validateProfileInput, ProfileInput } from "../../services/profile/validation";
import { calculateCompleteness, COMPLETE_THRESHOLD_PERCENTAGE } from "../../services/profile/completenessService";
import { ProfileDeps } from "./deps";
import { mergeProfileInput } from "./merge";

/** SRS-002-FR-010..016: partial update, preserving unrelated fields. */
export class UpdateProfileUseCase {
  constructor(private readonly deps: ProfileDeps) {}

  async execute(userId: string, input: ProfileInput): Promise<UserProfile> {
    const existing = await this.deps.userProfileRepository.findByUserId(userId);
    if (!existing) {
      throw new NotFoundError("No profile exists for this user yet");
    }

    const problems = validateProfileInput(input, { requireDisplayName: false });
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const now = this.deps.clock();
    const merged = mergeProfileInput(existing, input);
    const completeness = calculateCompleteness(merged);

    const updated: UserProfile = {
      ...merged,
      status: completeness.percentage >= COMPLETE_THRESHOLD_PERCENTAGE ? "COMPLETE" : "INCOMPLETE",
      version: existing.version + 1,
      updatedAt: now.toISOString(),
    };

    await this.deps.userProfileRepository.update(updated);
    return updated;
  }
}
