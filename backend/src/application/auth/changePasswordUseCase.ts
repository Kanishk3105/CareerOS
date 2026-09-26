import { NotFoundError, UnauthorizedError, ValidationError } from "../../common/errors";
import { validatePasswordPolicy } from "../../services/auth/passwordService";
import { AuthDeps } from "./deps";
import { writeAudit } from "./audit";

export interface ChangePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
  currentAccessTokenJti: string;
  currentAccessTokenExpiresAt: string;
}

/**
 * ARCH-007 §26: requires the current password, enforces the password
 * policy on the new one, and invalidates every other credential for
 * this account (all refresh tokens, plus the access token used to make
 * this very request) so a stolen session can't outlive a password
 * change (ARCH-007 §71).
 */
export class ChangePasswordUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(input: ChangePasswordInput): Promise<void> {
    const user = await this.deps.userRepository.findById(input.userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    const currentValid = await this.deps.passwordService.verify(input.currentPassword, user.passwordHash);
    if (!currentValid) {
      throw new UnauthorizedError("Current password is incorrect");
    }

    const problems = validatePasswordPolicy(input.newPassword);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const now = this.deps.clock();
    const newHash = await this.deps.passwordService.hash(input.newPassword);
    await this.deps.userRepository.update({
      ...user,
      passwordHash: newHash,
      version: user.version + 1,
      updatedAt: now.toISOString(),
    });

    await this.deps.refreshTokenRepository.revokeAllForUser(user.id, now.toISOString());
    await this.deps.revokedAccessTokenRepository.insert({
      jti: input.currentAccessTokenJti,
      expiresAt: input.currentAccessTokenExpiresAt,
    });

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_PASSWORD_CHANGED",
      userId: user.id,
      outcome: "success",
    });
  }
}
