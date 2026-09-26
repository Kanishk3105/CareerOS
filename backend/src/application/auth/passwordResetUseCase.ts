import { ValidationError } from "../../common/errors";
import { validatePasswordPolicy } from "../../services/auth/passwordService";
import { AuthDeps } from "./deps";
import { writeAudit } from "./audit";

/**
 * SRS-001-FR-012/013: always responds identically whether or not the
 * email exists, so the endpoint can't be used for account enumeration
 * (ARCH-007 §61).
 */
export class RequestPasswordResetUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(email: string): Promise<void> {
    const trimmed = email?.trim();
    if (!trimmed) {
      throw new ValidationError("email is required");
    }

    const user = await this.deps.userRepository.findByEmail(trimmed);
    if (!user) {
      return;
    }

    const now = this.deps.clock();
    const rawToken = this.deps.tokenService.generateOpaqueToken();
    await this.deps.verificationTokenRepository.insert({
      id: this.deps.idGenerator(),
      userId: user.id,
      type: "PASSWORD_RESET",
      tokenHash: this.deps.tokenService.hashOpaqueToken(rawToken),
      expiresAt: new Date(now.getTime() + this.deps.config.passwordResetTtlSeconds * 1000).toISOString(),
      usedAt: null,
      createdAt: now.toISOString(),
    });
    await this.deps.emailDispatcher.sendPasswordResetEmail(user, rawToken);

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_PASSWORD_RESET_REQUESTED",
      userId: user.id,
      outcome: "success",
    });
  }
}

/**
 * SRS-001-FR-014: single-use, expiring reset token; on success every
 * existing refresh token for the account is revoked (ARCH-007 §27, §71).
 */
export class ConfirmPasswordResetUseCase {
  constructor(private readonly deps: AuthDeps) {}

  async execute(rawToken: string, newPassword: string): Promise<void> {
    if (!rawToken) {
      throw new ValidationError("token is required");
    }
    const problems = validatePasswordPolicy(newPassword);
    if (problems.length > 0) {
      throw new ValidationError(problems.join("; "));
    }

    const now = this.deps.clock();
    const tokenHash = this.deps.tokenService.hashOpaqueToken(rawToken);
    const verificationToken = await this.deps.verificationTokenRepository.findByTokenHash(
      tokenHash,
      "PASSWORD_RESET"
    );

    const invalid =
      !verificationToken ||
      verificationToken.usedAt !== null ||
      new Date(verificationToken.expiresAt).getTime() <= now.getTime();
    if (invalid) {
      throw new ValidationError("Invalid or expired password reset token");
    }

    const user = await this.deps.userRepository.findById(verificationToken!.userId);
    if (!user) {
      throw new ValidationError("Invalid or expired password reset token");
    }

    const newHash = await this.deps.passwordService.hash(newPassword);
    await this.deps.userRepository.update({
      ...user,
      passwordHash: newHash,
      version: user.version + 1,
      updatedAt: now.toISOString(),
    });
    await this.deps.verificationTokenRepository.markUsed(verificationToken!.id, now.toISOString());
    await this.deps.refreshTokenRepository.revokeAllForUser(user.id, now.toISOString());

    await writeAudit(this.deps.auditEventRepository, this.deps.idGenerator, this.deps.clock, {
      eventType: "AUTH_PASSWORD_RESET_CONFIRMED",
      userId: user.id,
      outcome: "success",
    });
  }
}
