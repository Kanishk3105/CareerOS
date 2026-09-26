import { UserProfile } from "../../domain/profile/types";
import { NotFoundError } from "../../common/errors";
import { calculateCompleteness, CompletenessResult } from "../../services/profile/completenessService";
import { ProfileDeps } from "./deps";

export interface ProfileWithCompleteness {
  profile: UserProfile;
  completeness: CompletenessResult;
}

/** SRS-002-FR-006..009: retrieve the authenticated user's own profile only. */
export class GetOwnProfileUseCase {
  constructor(private readonly deps: ProfileDeps) {}

  async execute(userId: string): Promise<ProfileWithCompleteness> {
    const profile = await this.deps.userProfileRepository.findByUserId(userId);
    if (!profile) {
      throw new NotFoundError("No profile exists for this user yet");
    }
    return { profile, completeness: calculateCompleteness(profile) };
  }
}
