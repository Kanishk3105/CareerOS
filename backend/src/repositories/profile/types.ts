import { UserProfile } from "../../domain/profile/types";

export interface UserProfileRepository {
  findByUserId(userId: string): Promise<UserProfile | null>;
  insert(profile: UserProfile): Promise<void>;
  update(profile: UserProfile): Promise<void>;
}
