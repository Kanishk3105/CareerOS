import { UserProfileRepository } from "../../repositories/profile/types";

export interface ProfileDeps {
  userProfileRepository: UserProfileRepository;
  clock: () => Date;
  idGenerator: () => string;
}
