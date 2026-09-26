import { UnauthorizedError } from "../../common/errors";
import { AuthDeps } from "./deps";

export interface SessionInfo {
  authenticated: true;
  userId: string;
  role: string;
  status: string;
  emailVerified: boolean;
}

/** ARCH-007 §126: exposes only safe session information, never credentials. */
export class GetSessionUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(userId: string): Promise<SessionInfo> {
    const user = await this.deps.userRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedError("Session is no longer valid");
    }
    return {
      authenticated: true,
      userId: user.id,
      role: user.role,
      status: user.status,
      emailVerified: user.emailVerified,
    };
  }
}
